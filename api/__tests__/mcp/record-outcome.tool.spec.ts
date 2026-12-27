import { describe, expect, it, vi } from 'vitest';
import { RecordOutcomeTool } from '@mcp';
import { BadRequestError } from '@models';
import { outcomeService } from '@services';
import { sampleOutcome } from '../support/sample-outcome.ts';
import { sampleSavedRecipe } from '../support/sample-recipe.ts';

// The service is replaced here, at the tool's edge: its own spec checks the rules.
describe('Given the record_outcome tool', () => {
  describe('When Claude says how a recipe turned out', () => {
    it('Then the service gets the recipe and the outcome apart, and every outcome of the recipe comes back', async () => {
      expect.assertions(2);
      const outcomes = [sampleOutcome({ day: '2026-12-27' }), sampleOutcome({ rating: 'good', note: null })];
      const record = vi
        .spyOn(outcomeService, 'record')
        .mockResolvedValue(sampleSavedRecipe({ id: 'soup', title: 'Soup', outcomes }));

      await expect(
        new RecordOutcomeTool().run({ id: 'soup', day: '2026-12-27', rating: 'ok', note: 'Less salt' }),
      ).resolves.toStrictEqual({ id: 'soup', title: 'Soup', outcomes });
      expect(record).toHaveBeenCalledExactlyOnceWith('soup', { day: '2026-12-27', rating: 'ok', note: 'Less salt' });
    });
  });

  describe('When the day is still to come', () => {
    it('Then the service’s error goes on, for the MCP middleware to answer as a tool error', async () => {
      expect.assertions(1);
      const failure = new BadRequestError('day is still to come');
      vi.spyOn(outcomeService, 'record').mockRejectedValue(failure);

      await expect(
        new RecordOutcomeTool().run({ id: 'soup', day: '2999-01-01', rating: 'ok', note: null }),
      ).rejects.toBe(failure);
    });
  });

  describe('When Claude reads its definition', () => {
    it('Then the day and the note can be left out, and the rating cannot', () => {
      expect.assertions(2);
      const { inputSchema } = new RecordOutcomeTool();

      expect(inputSchema.parse({ id: 'soup', rating: 'good' })).toStrictEqual({
        id: 'soup',
        rating: 'good',
        note: null,
      });
      expect(inputSchema.safeParse({ id: 'soup' }).success).toBe(false);
    });

    it('Then it says that it takes the place of what was said of that day', () => {
      expect.assertions(1);

      expect(new RecordOutcomeTool().annotations).toEqual({
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: false,
      });
    });
  });
});
