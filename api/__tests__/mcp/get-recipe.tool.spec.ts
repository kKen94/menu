import { describe, expect, it, vi } from 'vitest';
import { GetRecipeTool } from '@mcp';
import { NotFoundError } from '@models';
import { recipeService } from '@services';
import { sampleOutcome } from '../support/sample-outcome.ts';
import { sampleRecipe, sampleSavedRecipe } from '../support/sample-recipe.ts';

// The service is replaced here, at the tool's edge: its own spec checks what it does with the database.
describe('Given the get_recipe tool', () => {
  describe('When the recipe is there', () => {
    it('Then it returns all of it, with every outcome', async () => {
      expect.assertions(2);
      const outcomes = [sampleOutcome(), sampleOutcome({ day: '2026-11-08', rating: 'redo', note: null })];
      const get = vi.spyOn(recipeService, 'get').mockResolvedValue(sampleSavedRecipe({ outcomes }));

      await expect(new GetRecipeTool().run({ id: 'egg-and-pea-soup' })).resolves.toStrictEqual({
        ...sampleRecipe(),
        outcomes,
      });
      expect(get).toHaveBeenCalledExactlyOnceWith('egg-and-pea-soup');
    });
  });

  describe('When it is not', () => {
    it('Then the service’s error goes on, for the MCP middleware to answer as a tool error', async () => {
      expect.assertions(1);
      const failure = new NotFoundError('There is no recipe with the id "no-such-soup"');
      vi.spyOn(recipeService, 'get').mockRejectedValue(failure);

      await expect(new GetRecipeTool().run({ id: 'no-such-soup' })).rejects.toBe(failure);
    });
  });
});
