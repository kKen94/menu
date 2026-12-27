import { describe, expect, it, vi } from 'vitest';
import { CreateRecipeTool } from '@mcp';
import { recipeService } from '@services';
import { sampleRecipe, sampleSavedRecipe } from '../support/sample-recipe.ts';

// The service is replaced here, at the tool's edge: its own spec checks the rules and the id already taken.
describe('Given the create_recipe tool', () => {
  describe('When the service saves the recipe', () => {
    it('Then it returns the recipe as a list shows it, with its id, and none of its steps', async () => {
      expect.assertions(3);
      const recipe = sampleRecipe();
      const create = vi.spyOn(recipeService, 'create').mockResolvedValue(sampleSavedRecipe());

      const result = await new CreateRecipeTool().run(recipe);

      expect(create).toHaveBeenCalledExactlyOnceWith(recipe);
      expect(result).toMatchObject({
        id: 'egg-and-pea-soup',
        title: 'Egg and pea soup',
        servings: 2,
        lastOutcome: null,
      });
      expect(result).not.toHaveProperty('steps');
    });
  });

  describe('When Claude reads its definition', () => {
    it('Then it says that it writes, overwrites nothing, and changes nothing the second time', () => {
      expect.assertions(1);

      expect(new CreateRecipeTool().annotations).toEqual({
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      });
    });
  });
});
