import { describe, expect, it } from 'vitest';
import { shoppingAtHomeOf, shoppingGroupsOf, shoppingProgressOf } from '@helpers';
import type { ShoppingItem, ShoppingRow } from '@models';
import { FOR_PASTA, shoppingItem } from '../support/sample-shopping';

const FOR_PIE: ShoppingItem['recipe'] = { id: 'apple-pie', title: 'Apple pie', servings: 4 };

/**
 * Lays out some lines, of things to buy.
 *
 * @param given - what matters of each line; its id is its place, from 1.
 * @returns the rows, whatever their place in the shop.
 */
const rowsOf = (...given: Partial<ShoppingItem>[]): ShoppingRow[] =>
  shoppingGroupsOf(given.map((fields, index) => shoppingItem({ id: index + 1, ...fields }))).flatMap(
    ({ rows }) => rows,
  );

describe('Given the lines of the shopping list', () => {
  describe('When the page lays out what to buy', () => {
    it('Then each place has its things, in the order of the page, and a place with none is left out', () => {
      expect.assertions(1);

      const groups = shoppingGroupsOf([
        shoppingItem({ id: 1, name: 'Miso', aisle: 'asian_shop' }),
        shoppingItem({ id: 2, name: 'Rice' }),
        shoppingItem({ id: 3, name: 'Lemon', aisle: 'produce', status: 'taken' }),
        shoppingItem({ id: 4, name: 'Oats' }),
      ]);

      expect(groups.map(({ label, rows }) => [label, rows.map(({ name }) => name)])).toEqual([
        ['Frutta e verdura', ['Lemon']],
        ['Scaffale', ['Rice', 'Oats']],
        ['Negozio asiatico', ['Miso']],
      ]);
    });

    it('Then what is still to be checked at home is not among them', () => {
      expect.assertions(1);

      expect(shoppingGroupsOf([shoppingItem({ aisle: 'at_home', status: 'to_check' })])).toEqual([]);
    });

    it.each<[string, Partial<ShoppingItem>[], string]>([
      ['on the shelves', [{ name: 'Garlic', aisle: 'at_home' }], 'Scaffale'],
      [
        'with the same thing for another recipe, when there is one',
        [
          { name: 'Garlic', aisle: 'at_home' },
          { name: 'garlic', aisle: 'produce' },
        ],
        'Frutta e verdura',
      ],
      [
        'on the shelves too when it comes from a place this release does not know',
        [{ name: 'Garlic', aisle: 'market' as ShoppingItem['aisle'] }],
        'Scaffale',
      ],
    ])('Then what is missing at home goes %s', (_case, given, place) => {
      expect.assertions(1);

      const groups = shoppingGroupsOf(given.map((fields, index) => shoppingItem({ id: index, ...fields })));

      expect(groups.map(({ label }) => label)).toEqual([place]);
    });
  });

  describe('When more lines say the same thing', () => {
    it('Then they are one row, whatever the capitals and the accents, and it stands for all of them', () => {
      expect.assertions(1);

      const rows = rowsOf({ name: 'Purè' }, { name: 'Oats' }, { name: ' pure' }, { name: 'PURÉ' });

      expect(rows.map(({ key, name, ids }) => [key, name, ids])).toEqual([
        ['pure', 'Purè', [1, 3, 4]],
        ['oats', 'Oats', [2]],
      ]);
    });

    it.each<[string, Partial<ShoppingItem>[], string]>([
      [
        'adds up what is counted the same way',
        [
          { quantity: 200, unit: 'g' },
          { quantity: 50, unit: 'g' },
        ],
        '250 g',
      ],
      [
        'rounds after the sum',
        [
          { quantity: 112.5, unit: 'g' },
          { quantity: 100, unit: 'g' },
        ],
        '215 g',
      ],
      [
        'adds up the two ends of a range',
        [
          { quantity: 50, quantityMax: 80, unit: 'g' },
          { quantity: 20, unit: 'g' },
        ],
        '70–100 g',
      ],
      [
        'keeps apart what cannot be added up',
        [{ quantity: 200, unit: 'g' }, { quantity: 2, unit: 'tablespoon' }, { amountText: 'a handful' }],
        '200 g + 2 cucchiai + a handful',
      ],
      ['says the same words once', [{ amountText: 'to taste' }, { amountText: 'to taste' }], 'to taste'],
      ['says nothing when nobody knows how much', [{}, {}], ''],
    ])('Then the amount %s', (_case, given, amount) => {
      expect.assertions(1);

      expect(rowsOf(...given)[0]?.amount).toBe(amount);
    });

    it('Then what is taken for a recipe is not bought again for another', () => {
      expect.assertions(1);
      const lines = [
        { quantity: 200, unit: 'g', recipe: FOR_PASTA, status: 'taken' },
        { quantity: 50, unit: 'g', recipe: FOR_PIE },
      ] satisfies Partial<ShoppingItem>[];

      expect(rowsOf(...lines)).toEqual([
        { key: 'flour', ids: [1, 2], name: 'Flour', amount: '50 g', detail: 'Apple pie', pressed: false },
      ]);
    });

    it('Then once all of it is taken the row says how much it was', () => {
      expect.assertions(1);

      expect(
        rowsOf({ quantity: 200, unit: 'g', status: 'taken' }, { quantity: 50, unit: 'g', status: 'taken' }),
      ).toEqual([{ key: 'flour', ids: [1, 2], name: 'Flour', amount: '250 g', detail: '', pressed: true }]);
    });
  });

  describe('When something is counted', () => {
    const lemon = { name: 'Lemon', namePlural: 'Lemons', recipe: FOR_PASTA };

    it.each<[string, Partial<ShoppingItem>[], string]>([
      ['half of one is one', [{ quantity: 0.5 }], 'Lemon 1'],
      ['two halves are one', [{ quantity: 0.5 }, { quantity: 0.5 }], 'Lemon 1'],
      ['more than one is two', [{ quantity: 0.5 }, { quantity: 1 }], 'Lemons 2'],
      ['a slice and a half are two', [{ quantity: 1.5, unit: 'slice' }], 'Lemons 2 fette'],
    ])('Then it is bought whole: %s', (_case, given, text) => {
      expect.assertions(1);

      const [row] = rowsOf(...given.map(fields => ({ ...lemon, ...fields })));

      expect(`${row?.name} ${row?.amount}`).toBe(text);
    });

    it('Then what a spoon or a glass measures is not', () => {
      expect.assertions(1);

      expect(rowsOf({ quantity: 0.5, unit: 'glass' })[0]?.amount).toBe('½ bicchiere');
    });
  });

  describe('When there is something to know about it', () => {
    it('Then the row says it in small: the remarks, then the recipes, each once', () => {
      expect.assertions(1);

      const rows = rowsOf(
        { note: 'Unwaxed', recipe: FOR_PASTA },
        { note: 'Unwaxed', recipe: FOR_PASTA },
        { note: 'Ripe', recipe: FOR_PIE },
      );

      expect(rows[0]?.detail).toBe('Unwaxed · Ripe · Lemon pasta · Apple pie');
    });

    it('Then the pack to buy is the amount, and what the recipe uses of it goes in small', () => {
      expect.assertions(1);

      const [row] = rowsOf({ quantity: 90, unit: 'g', buyAs: '1 packet', note: 'Dry', recipe: FOR_PASTA });

      expect([row?.amount, row?.detail]).toEqual(['1 packet', 'Dry · ne usi 90 g · Lemon pasta']);
    });

    it('Then a pack says nothing of the quantity when nobody knows it', () => {
      expect.assertions(1);

      const [row] = rowsOf({ buyAs: '1 packet' });

      expect([row?.amount, row?.detail]).toEqual(['1 packet', '']);
    });

    it('Then a pack for one recipe does not answer for two', () => {
      expect.assertions(1);

      const [row] = rowsOf({ quantity: 90, unit: 'g', buyAs: '1 packet' }, { quantity: 300, unit: 'g' });

      expect([row?.amount, row?.detail]).toEqual(['390 g', '']);
    });
  });

  it('Then what is usually at home is apart, pressed when it is missing', () => {
    expect.assertions(1);

    const rows = shoppingAtHomeOf([
      shoppingItem({ id: 1, name: 'Salt', aisle: 'at_home', status: 'to_check' }),
      shoppingItem({ id: 2, name: 'Oil', aisle: 'at_home', status: 'to_buy' }),
      shoppingItem({ id: 3, name: 'Honey', aisle: 'at_home', status: 'taken' }),
      shoppingItem({ id: 4, name: 'Rice' }),
    ]);

    expect(rows.map(({ name, pressed }) => [name, pressed])).toEqual([
      ['Salt', false],
      ['Oil', true],
      ['Honey', true],
    ]);
  });

  it.each<[string, boolean[]]>([
    ['Niente da comprare', []],
    ['Una cosa da prendere', [false]],
    ['3 cose da prendere', [false, false, false]],
    ['1 presa su 3', [false, true, false]],
    ['2 prese su 3', [true, true, false]],
    ['Hai preso tutto', [true, true]],
  ])('Then it says how far the shopping is: %s', (words, pressed) => {
    expect.assertions(1);
    const [row] = rowsOf({});

    expect(shoppingProgressOf(pressed.map(isPressed => ({ ...(row as ShoppingRow), pressed: isPressed })))).toBe(words);
  });
});
