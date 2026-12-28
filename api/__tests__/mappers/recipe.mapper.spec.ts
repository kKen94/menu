import { validateSync } from 'class-validator';
import { OutcomeDto, RecipeDto, RecipeIngredientDto, RecipeStepDto } from 'dto';
import { describe, expect, it } from 'vitest';
import { toRecipeDto } from '@mappers';
import { sampleOutcome } from '../support/sample-outcome.ts';
import { sampleIngredient, sampleSavedRecipe, sampleStep } from '../support/sample-recipe.ts';

describe('Given a whole recipe', () => {
  describe('When it is mapped to the dto', () => {
    it('Then the dto carries everything it holds but the search words, and passes its own validation', () => {
      expect.assertions(4);
      const recipe = sampleSavedRecipe({ outcomes: [sampleOutcome(), sampleOutcome({ day: '2026-11-08' })] });
      const { searchWords: _, ...shown } = recipe;

      const dto = toRecipeDto(recipe);

      expect(dto).toBeInstanceOf(RecipeDto);
      expect([dto.ingredients[0], dto.steps[0], dto.outcomes[0]]).toEqual([
        expect.any(RecipeIngredientDto),
        expect.any(RecipeStepDto),
        expect.any(OutcomeDto),
      ]);
      expect(validateSync(dto, { forbidUnknownValues: true, whitelist: true, forbidNonWhitelisted: true })).toEqual([]);
      // As it goes on the wire: the same recipe, whose fields with nothing in them are left out.
      expect(JSON.parse(JSON.stringify(dto))).toStrictEqual(
        JSON.parse(JSON.stringify(shown, (_key, value: unknown) => value ?? undefined)),
      );
    });

    it('Then a field with nothing in it is left out, never sent as null, at any depth', () => {
      expect.assertions(1);
      const empty = sampleSavedRecipe({
        subtitle: null,
        cuisine: null,
        tags: [],
        track: null,
        timeNote: null,
        lesson: null,
        equipment: [],
        ingredients: [sampleIngredient()],
        steps: [sampleStep()],
        notes: [{ title: null, text: null, items: ['One thing'] }],
        sources: [{ label: 'A cookbook', url: null }],
        proteins: [],
        proteinGrams: null,
        outcomes: [sampleOutcome({ note: null })],
      });

      expect(JSON.parse(JSON.stringify(toRecipeDto(empty)))).toStrictEqual({
        id: 'egg-and-pea-soup',
        title: 'Egg and pea soup',
        tags: [],
        stimuli: ['hands', 'palate'],
        audience: 'for_two',
        servings: 2,
        totalMinutes: 25,
        lastOutcome: { day: '2026-12-20', rating: 'ok' },
        equipment: [],
        ingredients: [{ name: 'Salt', wholeOnly: false, aisle: 'at_home' }],
        steps: [{ kind: 'cook', text: 'Stir.' }],
        notes: [{ items: ['One thing'] }],
        sources: [{ label: 'A cookbook' }],
        proteins: [],
        outcomes: [{ day: '2026-12-20', rating: 'ok' }],
      });
    });
  });
});
