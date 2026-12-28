import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { newRecipeSchema, recipeChangesSchema, recipeSchema, recipeSummarySchema } from '@schemas';
import { sampleRecipe, sampleSavedRecipe } from '../support/sample-recipe.ts';

/** The fields a new recipe has to give. */
const NEEDED = {
  id: 'toast',
  title: 'Toast',
  searchWords: ['Bread', 'Breakfast', 'Snack', 'Quick', 'Crisp', 'Cheap', 'Warm', 'Leftovers'],
  audience: 'solo',
  servings: 1,
  totalMinutes: 5,
  ingredients: [{ name: 'Bread', aisle: 'at_home' }],
  steps: [{ text: 'Toast it.' }],
};

describe('Given the schemas of a recipe', () => {
  describe('When a new recipe gives only what it has to', () => {
    it('Then the rest is empty', () => {
      expect.assertions(1);

      expect(newRecipeSchema.parse(NEEDED)).toStrictEqual({
        ...NEEDED,
        subtitle: null,
        cuisine: null,
        tags: [],
        track: null,
        stimuli: [],
        timeNote: null,
        lesson: null,
        equipment: [],
        ingredients: [
          {
            name: 'Bread',
            namePlural: null,
            quantity: null,
            quantityMax: null,
            unit: null,
            amountText: null,
            wholeOnly: false,
            aisle: 'at_home',
            buyAs: null,
            note: null,
          },
        ],
        steps: [
          {
            section: null,
            kind: 'cook',
            text: 'Toast it.',
            heatLevel: null,
            heatLevelAfter: null,
            cue: null,
            durationSeconds: null,
            durationMaxSeconds: null,
          },
        ],
        notes: [],
        sources: [],
        proteins: [],
        proteinGrams: null,
      });
    });

    it.each(Object.keys(NEEDED))('Then it is refused without its %s', field => {
      expect.assertions(1);
      const { [field]: _left, ...rest } = NEEDED as Record<string, unknown>;

      expect(newRecipeSchema.safeParse(rest).error?.issues.map(({ path }) => path)).toEqual([[field]]);
    });
  });

  describe('When a change leaves fields out', () => {
    it('Then they stay out, so nothing empties them', () => {
      expect.assertions(1);

      expect(recipeChangesSchema.parse({ id: 'toast', servings: 2 })).toStrictEqual({ id: 'toast', servings: 2 });
    });

    it('Then null passes for a field that can be empty, and for no other', () => {
      expect.assertions(2);

      expect(recipeChangesSchema.parse({ id: 'toast', subtitle: null })).toStrictEqual({ id: 'toast', subtitle: null });
      expect(recipeChangesSchema.safeParse({ id: 'toast', title: null }).success).toBe(false);
    });
  });

  describe('When an open chat, which has the description from before a release, sends a new number as text', () => {
    it('Then the grams of protein are the number it says, in a new recipe and in a change', () => {
      expect.assertions(2);

      expect(newRecipeSchema.parse({ ...NEEDED, proteinGrams: '39' })).toMatchObject({ proteinGrams: 39 });
      expect(recipeChangesSchema.parse({ id: 'toast', proteinGrams: '39' })).toStrictEqual({
        id: 'toast',
        proteinGrams: 39,
      });
    });

    it.each(['', ' ', 'many', '39.5', '-3', '39 g', '1e2'])('Then %j is refused: it says no whole number', text => {
      expect.assertions(1);

      expect(recipeChangesSchema.safeParse({ id: 'toast', proteinGrams: text }).success).toBe(false);
    });

    it('Then what Claude reads still asks for a whole number, or for nothing', () => {
      expect.assertions(1);

      expect(z.toJSONSchema(recipeChangesSchema, { io: 'input' }).properties?.['proteinGrams']).toMatchObject({
        anyOf: [{ type: 'integer', minimum: 0, maximum: 200 }, { type: 'null' }],
      });
    });
  });

  describe('When a field nobody knows is there', () => {
    it.each([
      ['a new recipe', newRecipeSchema, { ...NEEDED, colour: 'brown' }],
      ['a change', recipeChangesSchema, { id: 'toast', colour: 'brown' }],
      ['an ingredient', recipeChangesSchema, { id: 'toast', ingredients: [{ name: 'Bread', aisle: 'shelf', kg: 1 }] }],
      ['a step', recipeChangesSchema, { id: 'toast', steps: [{ text: 'Toast it.', level: 5 }] }],
      ['a note', recipeChangesSchema, { id: 'toast', notes: [{ body: 'Hot.' }] }],
      ['a source', recipeChangesSchema, { id: 'toast', sources: [{ label: 'A site', link: 'https://example.com' }] }],
      ['a protein food', recipeChangesSchema, { id: 'toast', proteins: [{ food: 'eggs', portions: 1, grams: 60 }] }],
    ])('Then %s is refused, rather than saved without it', (_case, schema, data) => {
      expect.assertions(1);

      expect(schema.safeParse(data).error?.issues).toMatchObject([{ code: 'unrecognized_keys' }]);
    });
  });

  describe('When a whole recipe is read through the summary', () => {
    it('Then only what a list shows is left', () => {
      expect.assertions(1);

      expect(Object.keys(recipeSummarySchema.parse(sampleSavedRecipe()))).toEqual([
        'id',
        'title',
        'subtitle',
        'cuisine',
        'tags',
        'track',
        'stimuli',
        'audience',
        'servings',
        'totalMinutes',
        'lastOutcome',
      ]);
    });
  });

  describe('When a recipe that was read is saved again', () => {
    it('Then it has the shape of a new one, and of a change', () => {
      expect.assertions(2);
      const recipe = recipeSchema.parse(sampleRecipe());

      expect(newRecipeSchema.parse(recipe)).toStrictEqual(sampleRecipe());
      expect(recipeChangesSchema.parse(recipe)).toStrictEqual(sampleRecipe());
    });
  });
});
