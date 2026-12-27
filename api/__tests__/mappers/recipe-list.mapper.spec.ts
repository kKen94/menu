import { validateSync } from 'class-validator';
import { OutcomeDto, RecipeListDto, RecipeSummaryDto } from 'dto';
import { describe, expect, it } from 'vitest';
import { toRecipeListDto } from '@mappers';
import { sampleOutcome } from '../support/sample-outcome.ts';
import { sampleSavedRecipe } from '../support/sample-recipe.ts';

describe('Given the recipes a list shows', () => {
  describe('When they are mapped to the dto', () => {
    it('Then each carries what a list shows and nothing else, and the dto passes its own validation', () => {
      expect.assertions(5);
      // A whole recipe is a summary too, for the compiler: what a list does not show must not leave with it.
      const recipes = [
        sampleSavedRecipe({ outcomes: [sampleOutcome(), sampleOutcome({ day: '2026-11-08' })] }),
        sampleSavedRecipe({ id: 'plain', subtitle: null, cuisine: null, track: null }),
      ];

      const dto = toRecipeListDto({ recipes, cuisines: ['Italia'], tags: ['Soup', 'Quick'] });

      expect(dto).toBeInstanceOf(RecipeListDto);
      expect(dto.recipes).toEqual([expect.any(RecipeSummaryDto), expect.any(RecipeSummaryDto)]);
      expect(dto.recipes[0]?.lastOutcome).toBeInstanceOf(OutcomeDto);
      expect(validateSync(dto, { forbidUnknownValues: true, whitelist: true, forbidNonWhitelisted: true })).toEqual([]);
      expect(JSON.parse(JSON.stringify(dto))).toStrictEqual({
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
            lastOutcome: { day: '2026-12-20', rating: 'ok', note: 'Less salt' },
          },
          {
            id: 'plain',
            title: 'Egg and pea soup',
            tags: ['Soup', 'Quick'],
            stimuli: ['hands', 'palate'],
            audience: 'for_two',
            servings: 2,
            totalMinutes: 25,
          },
        ],
        cuisines: ['Italia'],
        tags: ['Soup', 'Quick'],
      });
    });
  });
});
