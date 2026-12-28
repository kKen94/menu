import { describe, expect, it } from 'vitest';
import { proteinTextOf, recipeFactsOf, recipeHeaderOf } from '@helpers';
import type { Recipe } from '@models';
import { SAMPLE_RECIPE, SAMPLE_SUMMARY } from '../support/sample-recipe';

describe('Given a recipe in a list', () => {
  it('Then its facts are where it is from, when it says so, and how long it takes', () => {
    expect.assertions(2);

    expect(recipeFactsOf(SAMPLE_SUMMARY)).toEqual(['Italy', '25 min']);
    expect(recipeFactsOf({ ...SAMPLE_SUMMARY, cuisine: undefined, totalMinutes: 90 })).toEqual(['1 h 30 min']);
  });
});

describe('Given the top of a recipe', () => {
  it('Then it says what the recipe is, in words', () => {
    expect.assertions(1);

    expect(
      recipeHeaderOf({ ...SAMPLE_SUMMARY, lastOutcome: { day: '2026-12-26', rating: 'redo' } }, '2026-12-27'),
    ).toEqual({
      title: 'Lemon pasta',
      subtitle: 'Creamy without cream',
      tags: 'First course · Pasta',
      facts: ['Italy', '25 min', 'Allena: tecnica, gusto'],
      track: 'Linea della tradizione',
      last: { day: '2026-12-26', label: 'ieri', rating: 'redo' },
    });
  });

  it('Then what the recipe does not say is left out', () => {
    expect.assertions(1);
    const { subtitle, cuisine, track, ...rest } = SAMPLE_SUMMARY;

    const { facts, tags, ...others } = recipeHeaderOf({ ...rest, tags: [] }, '2026-12-27');

    expect([facts, tags, others.subtitle, others.track, others.last, subtitle, cuisine, track].slice(0, 5)).toEqual([
      ['25 min', 'Allena: tecnica, gusto'],
      '',
      undefined,
      undefined,
      undefined,
    ]);
  });
});

describe('Given what a recipe gives one person of proteins', () => {
  it.each<[string, Pick<Recipe, 'proteinGrams' | 'proteins'>, string]>([
    [
      'the grams come first, and are about right',
      { proteinGrams: 39, proteins: [{ food: 'cheese', portions: 0.75 }] },
      'circa 39\u00a0g in tutto, con ¾\u00a0di porzione di formaggi',
    ],
    [
      'more than one food reads as a sentence',
      {
        proteinGrams: 52,
        proteins: [
          { food: 'red_meat', portions: 1.5 },
          { food: 'eggs', portions: 0.5 },
          { food: 'cheese', portions: 1 },
        ],
      },
      'circa 52\u00a0g in tutto, con 1½\u00a0porzioni di carne rossa, ½\u00a0porzione di uova e 1\u00a0porzione di formaggi',
    ],
    [
      'a portion that is nearly one is one',
      { proteins: [{ food: 'preserved_fish', portions: 0.97 }] },
      '1\u00a0porzione di pesce conservato',
    ],
    ['a dish with no protein food still has its grams', { proteinGrams: 22, proteins: [] }, 'circa 22\u00a0g in tutto'],
    ['none at all is an answer too', { proteinGrams: 0, proteins: [] }, 'circa 0\u00a0g in tutto'],
    ['nothing is said when nobody knows', { proteins: [] }, ''],
  ])('Then %s', (_case, proteins, text) => {
    expect.assertions(1);
    const { proteinGrams: _, ...rest } = SAMPLE_RECIPE;

    expect(proteinTextOf({ ...rest, ...proteins })).toBe(text);
  });
});
