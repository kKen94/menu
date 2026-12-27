import { describe, expect, it } from 'vitest';
import { filterRowsOf, recipeFiltersOf, recipeQueryOf } from '@helpers';
import type { RecipeQuery } from '@models';

/** Every filter there is, in use. */
const IN_USE: RecipeQuery = {
  cerca: 'lemon',
  cucina: 'Italy',
  tipo: 'Pasta',
  minuti: '30',
  per: 'solo',
  allena: 'head',
  stato: 'to_try',
};

describe('Given the address of Ricette', () => {
  describe('When it holds filters', () => {
    it('Then each one is read, without the spaces around it', () => {
      expect.assertions(1);

      expect(recipeQueryOf({ ...IN_USE, cerca: ' lemon ' })).toEqual(IN_USE);
    });
  });

  describe('When somebody wrote it by hand', () => {
    it.each<[string, Record<string, unknown>]>([
      ['a blank filter', { tipo: ' ' }],
      ['a filter given twice', { cucina: ['Italy', 'Japan'] }],
      ['a time that is not one of the choices', { minuti: '7' }],
      ['a value the api does not know', { per: 'everybody', allena: 'patience', stato: 'eaten' }],
      ['a filter there is not', { page: '2' }],
    ])('Then %s is left out', (_case, params) => {
      expect.assertions(1);

      expect(recipeQueryOf(params)).toEqual({});
    });
  });
});

describe('Given the filters in use', () => {
  it('Then the api gets each one under its own name, the time as a number', () => {
    expect.assertions(1);

    expect(recipeFiltersOf(IN_USE)).toEqual({
      words: 'lemon',
      cuisine: 'Italy',
      tag: 'Pasta',
      maxMinutes: 30,
      audience: 'solo',
      stimulus: 'head',
      status: 'to_try',
    });
  });

  it('Then without any the api gets no value', () => {
    expect.assertions(1);

    expect(Object.values(recipeFiltersOf({})).every(value => value === undefined)).toBe(true);
  });
});

describe('Given the filters to show', () => {
  /**
   * Reads the choices of a filter.
   *
   * @param rows - the filters.
   * @param param - the filter's name in the address.
   * @returns the names of its choices, in order.
   */
  const labelsOf = (rows: ReturnType<typeof filterRowsOf>, param: string): string[] | undefined =>
    rows.find(row => row.param === param)?.choices.map(({ label }) => label);

  it('Then they are in the order of the page, and each starts with the choice that filters nothing', () => {
    expect.assertions(2);

    const rows = filterRowsOf({});

    expect(rows.map(({ label }) => label)).toEqual(['Cucina', 'Tipo', 'Tempo', 'Per', 'Allena', 'Stato']);
    expect(rows.every(({ choices }) => choices[0]?.value === '')).toBe(true);
  });

  it('Then the cuisines and the tags are the recipes’ own', () => {
    expect.assertions(2);

    const rows = filterRowsOf({ cucina: 'Italy' }, ['Italy', 'Japan'], ['Pasta']);

    expect(labelsOf(rows, 'cucina')).toEqual(['Tutte', 'Italy', 'Japan']);
    expect(labelsOf(rows, 'tipo')).toEqual(['Tutti', 'Pasta']);
  });

  it('Then the one in use is there even when no recipe has it, or they have not arrived yet', () => {
    expect.assertions(2);

    expect(labelsOf(filterRowsOf({ tipo: 'Soup' }, ['Italy'], ['Pasta']), 'tipo')).toEqual(['Tutti', 'Pasta', 'Soup']);
    expect(labelsOf(filterRowsOf({ cucina: 'Japan' }), 'cucina')).toEqual(['Tutte', 'Japan']);
  });
});
