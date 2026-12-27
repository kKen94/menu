import { describe, expect, it, vi } from 'vitest';
import { UpdateRecipeTool } from '@mcp';
import { recipeService } from '@services';
import { sampleSavedRecipe } from '../support/sample-recipe.ts';

// The service is replaced here, at the tool's edge: its own spec checks the rules and the recipe that is not there.
describe('Given the update_recipe tool', () => {
  describe('When the service saves the change', () => {
    it('Then the id and the changes reach it apart, and the recipe comes back as a list shows it', async () => {
      expect.assertions(3);
      const update = vi.spyOn(recipeService, 'update').mockResolvedValue(sampleSavedRecipe({ servings: 4 }));

      const result = await new UpdateRecipeTool().run({ id: 'egg-and-pea-soup', servings: 4, subtitle: null });

      expect(update).toHaveBeenCalledExactlyOnceWith('egg-and-pea-soup', { servings: 4, subtitle: null });
      expect(result).toMatchObject({ id: 'egg-and-pea-soup', servings: 4 });
      expect(result).not.toHaveProperty('steps');
    });
  });

  describe('When Claude reads its definition', () => {
    it('Then it says that it overwrites what is saved', () => {
      expect.assertions(1);

      expect(new UpdateRecipeTool().annotations).toEqual({
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: false,
      });
    });
  });
});
