import { describe, expect, it } from 'vitest';
import { recipeFilterProblems, recipeIdProblems, recipeProblems } from '@helpers';
import type { FieldProblem, RecipeContent, RecipeFilters } from '@models';
import { sampleIngredient, sampleRecipe, sampleStep } from '../support/sample-recipe.ts';

/** A step that tastes, which every list of steps needs. */
const TASTE = sampleStep({ kind: 'taste', text: 'Taste it.' });

/**
 * @param problems - the problems found.
 * @returns each as the sentence the caller reads.
 */
function sentences(problems: readonly FieldProblem[]): string[] {
  return problems.map(({ field, problem }) => `${field} ${problem}`);
}

/**
 * @param count - how many.
 * @returns as many search words, all different: `word 0`, `word 1` and so on.
 */
function someWords(count: number): string[] {
  return Array.from({ length: count }, (_value, index) => `word ${index}`);
}

describe('Given the rules on a recipe’s id', () => {
  describe('When the id follows them', () => {
    it.each(['ragu', 'cacio-e-pepe', 'pasta-4-formaggi', 'a'.repeat(80)])('Then %s passes', id => {
      expect.assertions(1);

      expect(recipeIdProblems(id)).toEqual([]);
    });
  });

  describe('When it does not', () => {
    it.each(['', ' ', 'Ragu', 'ragù', 'cacio e pepe', '-ragu', 'ragu-', 'cacio--pepe', 'ragu\n', 'a'.repeat(81)])(
      'Then %j is refused, and the message says what an id looks like',
      id => {
        expect.assertions(1);

        expect(sentences(recipeIdProblems(id))).toEqual([
          'id is not an id: it is lower-case words joined by dashes, such as "cacio-e-pepe", up to 80 characters',
        ]);
      },
    );
  });
});

describe('Given the rules on what a recipe holds', () => {
  describe('When a recipe follows them', () => {
    it('Then a whole one passes', () => {
      expect.assertions(1);

      expect(recipeProblems(sampleRecipe())).toEqual([]);
    });

    it('Then one with everything empty that can be passes', () => {
      expect.assertions(1);
      const bare = sampleRecipe({
        subtitle: null,
        cuisine: null,
        tags: [],
        track: null,
        stimuli: [],
        timeNote: null,
        lesson: null,
        equipment: [],
        ingredients: [sampleIngredient()],
        steps: [TASTE],
        notes: [],
        sources: [],
        proteins: [],
        proteinGrams: null,
      });

      expect(recipeProblems(bare)).toEqual([]);
    });

    it.each<[string, Partial<RecipeContent>]>([
      ['no change', {}],
      ['a title alone', { title: 'Soup' }],
      ['the lowest limits', { servings: 1, totalMinutes: 1, proteinGrams: 0, searchWords: someWords(8) }],
      ['the highest limits', { servings: 20, totalMinutes: 4_320, proteinGrams: 200, searchWords: someWords(25) }],
      ['the heat levels at their ends', { steps: [TASTE, sampleStep({ heatLevel: 1, heatLevelAfter: 9 })] }],
      ['a second and three days', { steps: [TASTE, sampleStep({ durationSeconds: 1, durationMaxSeconds: 259_200 })] }],
      ['a very small quantity', { ingredients: [sampleIngredient({ quantity: 0.01, unit: 'g' })] }],
      ['a source’s address in capitals', { sources: [{ label: 'A site', url: 'HTTPS://EXAMPLE.COM' }] }],
    ])('Then %s passes', (_case, content) => {
      expect.assertions(1);

      expect(recipeProblems(content)).toEqual([]);
    });
  });

  describe('When a field breaks one', () => {
    it.each<[string, Partial<RecipeContent>, string]>([
      ['a blank title', { title: ' ' }, 'title is blank: write it, or leave it out'],
      ['an empty subtitle', { subtitle: '' }, 'subtitle is blank: write it, or leave it out'],
      ['a blank cuisine', { cuisine: '\t' }, 'cuisine is blank: write it, or leave it out'],
      ['a blank time note', { timeNote: '' }, 'timeNote is blank: write it, or leave it out'],
      ['a blank lesson', { lesson: '\n' }, 'lesson is blank: write it, or leave it out'],
      ['a blank tag', { tags: ['Soup', ''] }, 'tags.1 is blank: write it, or leave it out'],
      ['a blank tool', { equipment: [' '] }, 'equipment.0 is blank: write it, or leave it out'],
      [
        'a blank search word',
        { searchWords: [...someWords(8), ' '] },
        'searchWords.8 is blank: write it, or leave it out',
      ],
      [
        'a search word twice',
        { searchWords: [...someWords(8), 'WORD 0'] },
        'searchWords.8 repeats an earlier one: each goes once',
      ],
      [
        'seven search words',
        { searchWords: someWords(7) },
        'searchWords is 7: the number of search words goes from 8 to 25, in whole numbers',
      ],
      [
        '26 search words',
        { searchWords: someWords(26) },
        'searchWords is 26: the number of search words goes from 8 to 25, in whole numbers',
      ],
      ['a tag twice', { tags: ['Soup', 'Quick', 'soup '] }, 'tags.2 repeats an earlier one: each goes once'],
      ['a stimulus twice', { stimuli: ['head', 'head'] }, 'stimuli.1 repeats an earlier one: each goes once'],
      ['a tool twice', { equipment: ['Pot', 'pot'] }, 'equipment.1 repeats an earlier one: each goes once'],
      ['no servings', { servings: 0 }, 'servings is 0: the number of servings goes from 1 to 20, in whole numbers'],
      ['21 servings', { servings: 21 }, 'servings is 21: the number of servings goes from 1 to 20, in whole numbers'],
      [
        'half a serving',
        { servings: 1.5 },
        'servings is 1.5: the number of servings goes from 1 to 20, in whole numbers',
      ],
      [
        'servings that are not a number',
        { servings: NaN },
        'servings is NaN: the number of servings goes from 1 to 20, in whole numbers',
      ],
      [
        'more than three days',
        { totalMinutes: 4_321 },
        'totalMinutes is 4321: the time in minutes goes from 1 to 4320, in whole numbers',
      ],
      [
        'the grams of protein of the whole recipe',
        { proteinGrams: 201 },
        'proteinGrams is 201: the protein one serving gives, in grams, goes from 0 to 200, in whole numbers',
      ],
      [
        'half a gram of protein',
        { proteinGrams: 12.5 },
        'proteinGrams is 12.5: the protein one serving gives, in grams, goes from 0 to 200, in whole numbers',
      ],
      ['no ingredients', { ingredients: [] }, 'ingredients is empty: a recipe has at least one ingredient'],
      ['no steps', { steps: [] }, 'steps has no step of kind "taste": a recipe has at least one'],
      [
        'no step that tastes',
        { steps: [sampleStep()] },
        'steps has no step of kind "taste": a recipe has at least one',
      ],
      [
        'a protein food twice',
        {
          proteins: [
            { food: 'eggs', portions: 1 },
            { food: 'eggs', portions: 2 },
          ],
        },
        'proteins.1 repeats an earlier one: each goes once',
      ],
      [
        'no portions of a protein food',
        { proteins: [{ food: 'fish', portions: 0 }] },
        'proteins.0.portions is 0: portions are more than 0',
      ],
      [
        'a note that says nothing',
        { notes: [{ title: 'Leftovers', text: null, items: [] }] },
        'notes.0 says nothing: a note has some text, a list of items or both',
      ],
      [
        'a blank note title',
        { notes: [{ title: '', text: 'Two days.', items: [] }] },
        'notes.0.title is blank: write it, or leave it out',
      ],
      [
        'a blank note',
        { notes: [{ title: null, text: ' ', items: [] }] },
        'notes.0.text is blank: write it, or leave it out',
      ],
      [
        'a blank item of a note',
        { notes: [{ title: null, text: null, items: ['One', ''] }] },
        'notes.0.items.1 is blank: write it, or leave it out',
      ],
      [
        'a source without a name',
        { sources: [{ label: '', url: null }] },
        'sources.0.label is blank: write it, or leave it out',
      ],
    ])('Then %s is refused', (_case, content, expected) => {
      expect.assertions(1);

      expect(sentences(recipeProblems(content))).toEqual([expected]);
    });

    it.each(['example.com', 'javascript:alert(1)', 'https://', 'ftp://example.com', ''])(
      'Then a source whose address is %j is refused',
      url => {
        expect.assertions(1);

        expect(sentences(recipeProblems({ sources: [{ label: 'A site', url }] }))).toEqual([
          'sources.0.url is not a web address: it starts with https:// or http://',
        ]);
      },
    );
  });

  describe('When an ingredient breaks one', () => {
    it.each([
      ['a blank name', { name: ' ' }, 'name is blank: write it, or leave it out'],
      ['a blank plural', { namePlural: '' }, 'namePlural is blank: write it, or leave it out'],
      ['a blank amount', { amountText: '' }, 'amountText is blank: write it, or leave it out'],
      ['a blank way to buy it', { buyAs: '' }, 'buyAs is blank: write it, or leave it out'],
      ['a blank note', { note: '' }, 'note is blank: write it, or leave it out'],
      ['a quantity of 0', { quantity: 0, unit: 'g' }, 'quantity is 0: a quantity is more than 0'],
      ['a negative quantity', { quantity: -1, unit: 'g' }, 'quantity is -1: a quantity is more than 0'],
      ['a quantity that is not a number', { quantity: NaN, unit: 'g' }, 'quantity is NaN: a quantity is more than 0'],
      [
        'a quantity without a unit',
        { quantity: 2 },
        'unit is missing: a quantity goes with its unit, which is "piece" for what is counted',
      ],
      [
        'a unit without a quantity',
        { unit: 'g' },
        'quantity is missing: unit goes with it, while an amount in words goes in amountText alone',
      ],
      [
        'a unit with an amount in words',
        { unit: 'g', amountText: 'a little' },
        'quantity is missing: unit goes with it, while an amount in words goes in amountText alone',
      ],
      [
        'the end of a range without its start',
        { quantityMax: 100 },
        'quantity is missing: quantityMax goes with it, while an amount in words goes in amountText alone',
      ],
      [
        'a range that goes down',
        { quantity: 100, quantityMax: 80, unit: 'g' },
        'quantityMax is 80: the upper end of a range is more than its start, 100',
      ],
      [
        'a range of one value',
        { quantity: 100, quantityMax: 100, unit: 'g' },
        'quantityMax is 100: the upper end of a range is more than its start, 100',
      ],
      [
        'a quantity and an amount in words',
        { quantity: 100, unit: 'g', amountText: 'a little' },
        'amountText is there with a quantity: an amount is a number or some words, not both, and a remark goes in note',
      ],
    ] as const)('Then %s is refused, naming the ingredient', (_case, changes, expected) => {
      expect.assertions(1);

      const problems = recipeProblems({ ingredients: [sampleIngredient(), sampleIngredient(changes)] });

      expect(sentences(problems)).toEqual([`ingredients.1.${expected}`]);
    });
  });

  describe('When a step breaks one', () => {
    it.each([
      ['a blank section', { section: '' }, 'section is blank: write it, or leave it out'],
      ['a blank text', { text: '' }, 'text is blank: write it, or leave it out'],
      ['a blank cue', { cue: ' ' }, 'cue is blank: write it, or leave it out'],
      ['a heat level of 12', { heatLevel: 12 }, 'heatLevel is 12: the heat level goes from 1 to 9, in whole numbers'],
      ['a heat level of 0', { heatLevel: 0 }, 'heatLevel is 0: the heat level goes from 1 to 9, in whole numbers'],
      [
        'a heat level between two',
        { heatLevel: 2.5 },
        'heatLevel is 2.5: the heat level goes from 1 to 9, in whole numbers',
      ],
      [
        'a second heat level of 10',
        { heatLevel: 9, heatLevelAfter: 10 },
        'heatLevelAfter is 10: the heat level goes from 1 to 9, in whole numbers',
      ],
      [
        'a second heat level alone',
        { heatLevelAfter: 7 },
        'heatLevel is missing: heatLevelAfter is the level the step moves to',
      ],
      [
        'the same heat level twice',
        { heatLevel: 7, heatLevelAfter: 7 },
        'heatLevelAfter is 7, as heatLevel: leave it out when the level does not change',
      ],
      [
        'no seconds',
        { durationSeconds: 0 },
        'durationSeconds is 0: the duration in seconds goes from 1 to 259200, in whole numbers',
      ],
      [
        'more than three days',
        { durationSeconds: 60, durationMaxSeconds: 259_201 },
        'durationMaxSeconds is 259201: the duration in seconds goes from 1 to 259200, in whole numbers',
      ],
      [
        'the end of a duration without its start',
        { durationMaxSeconds: 600 },
        'durationSeconds is missing: durationMaxSeconds is the upper end of a range that starts there',
      ],
      [
        'a duration that goes down',
        { durationSeconds: 600, durationMaxSeconds: 480 },
        'durationMaxSeconds is 480: the upper end of a range is more than its start, 600',
      ],
    ] as const)('Then %s is refused, naming the step', (_case, changes, expected) => {
      expect.assertions(1);

      expect(sentences(recipeProblems({ steps: [TASTE, sampleStep(changes)] }))).toEqual([`steps.1.${expected}`]);
    });
  });

  describe('When several fields break one', () => {
    it('Then each is reported, in the order of the fields', () => {
      expect.assertions(1);

      const problems = recipeProblems(sampleRecipe({ title: '', servings: 0, ingredients: [], steps: [] }));

      expect(problems.map(({ field }) => field)).toEqual(['title', 'servings', 'ingredients', 'steps']);
    });
  });
});

describe('Given the rules on a search', () => {
  describe('When the filters follow them', () => {
    it.each<[string, RecipeFilters]>([
      ['no filter, and no limit', {}],
      ['no filter', { limit: 20 }],
      [
        'every filter',
        { words: 'egg soup', cuisine: 'Italia', tag: 'Quick', ingredient: 'peas', maxMinutes: 30, limit: 50 },
      ],
      ['the lowest limits', { maxMinutes: 1, limit: 1 }],
      ['the longest question', { words: 'a'.repeat(200) }],
    ])('Then %s passes', (_case, filters) => {
      expect.assertions(1);

      expect(recipeFilterProblems(filters)).toEqual([]);
    });
  });

  describe('When one breaks them', () => {
    it.each<[string, RecipeFilters, string]>([
      ['blank words', { words: ' ', limit: 20 }, 'words is blank: write it, or leave it out'],
      ['too long a question', { words: 'a'.repeat(201) }, 'words has 201 characters: it can have 200 at most'],
      ['a blank cuisine', { cuisine: '', limit: 20 }, 'cuisine is blank: write it, or leave it out'],
      ['a blank tag', { tag: '', limit: 20 }, 'tag is blank: write it, or leave it out'],
      ['a blank ingredient', { ingredient: '', limit: 20 }, 'ingredient is blank: write it, or leave it out'],
      [
        'no minutes',
        { maxMinutes: 0, limit: 20 },
        'maxMinutes is 0: the time in minutes goes from 1 to 4320, in whole numbers',
      ],
      [
        'no recipes',
        { limit: 0 },
        'limit is 0: the number of recipes to give back goes from 1 to 50, in whole numbers',
      ],
      [
        'too many recipes',
        { limit: 51 },
        'limit is 51: the number of recipes to give back goes from 1 to 50, in whole numbers',
      ],
    ])('Then %s is refused', (_case, filters, expected) => {
      expect.assertions(1);

      expect(sentences(recipeFilterProblems(filters))).toEqual([expected]);
    });
  });
});
