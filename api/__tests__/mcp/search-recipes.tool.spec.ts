import { describe, expect, it, vi } from 'vitest';
import { SearchRecipesTool } from '@mcp';
import { recipeService } from '@services';
import { sampleOutcome } from '../support/sample-outcome.ts';
import { sampleSavedRecipe } from '../support/sample-recipe.ts';

// The service is replaced here, at the tool's edge: its own spec checks the rules, the repository's the queries.
describe('Given the search_recipes tool', () => {
  describe('When every recipe found fits in the answer', () => {
    it('Then it returns them as a list shows them, and says how many they are', async () => {
      expect.assertions(2);
      const recipes = [sampleSavedRecipe({ outcomes: [sampleOutcome()] })];
      const search = vi.spyOn(recipeService, 'search').mockResolvedValue({ total: 1, recipes });

      const result = await new SearchRecipesTool().run({ words: 'soup', limit: 20 });

      expect(search).toHaveBeenCalledExactlyOnceWith({ words: 'soup', limit: 20 });
      expect(result).toStrictEqual({
        message: 'Recipes found: 1',
        total: 1,
        recipes: [
          {
            id: 'egg-and-pea-soup',
            title: 'Egg and pea soup',
            subtitle: 'One pot, and an egg that sets in the broth',
            cuisine: 'Italia',
            tags: ['Soup', 'Quick'],
            track: 'tradition',
            stimuli: ['hands', 'palate'],
            audience: 'for_two',
            servings: 2,
            totalMinutes: 25,
            lastOutcome: sampleOutcome(),
          },
        ],
      });
    });
  });

  describe('When nothing is found', () => {
    it('Then it says so, with an empty list', async () => {
      expect.assertions(1);
      vi.spyOn(recipeService, 'search').mockResolvedValue({ total: 0, recipes: [] });

      await expect(new SearchRecipesTool().run({ tag: 'Nothing', limit: 20 })).resolves.toStrictEqual({
        message: 'Recipes found: 0',
        total: 0,
        recipes: [],
      });
    });
  });

  describe('When the limit leaves some out', () => {
    it('Then the message says how many are here out of how many, and what to do', async () => {
      expect.assertions(1);
      const recipes = [sampleSavedRecipe(), sampleSavedRecipe({ id: 'another-soup' })];
      vi.spyOn(recipeService, 'search').mockResolvedValue({ total: 84, recipes });

      await expect(new SearchRecipesTool().run({ limit: 2 })).resolves.toMatchObject({
        message: 'Recipes found: 84. These are the first 2: narrow the search, or raise the limit up to 50',
        total: 84,
      });
    });
  });

  describe('When Claude reads its definition', () => {
    it('Then every filter can be left out, and the limit is 20', () => {
      expect.assertions(1);

      expect(new SearchRecipesTool().inputSchema.parse({})).toStrictEqual({ limit: 20 });
    });
  });
});
