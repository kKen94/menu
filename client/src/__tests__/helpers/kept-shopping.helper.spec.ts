import { describe, expect, it } from 'vitest';
import { keptShoppingOf, shoppingItemsOf, unsentAfter } from '@helpers';
import type { KeptShopping } from '@models';
import { FOR_PASTA, shoppingItem } from '../support/sample-shopping';

const FLOUR = shoppingItem({ id: 1, quantity: 200, unit: 'g', recipe: FOR_PASTA });
const LEMON = shoppingItem({ id: 2, name: 'Lemon', aisle: 'produce' });

describe('Given the shopping list the browser kept', () => {
  it('Then what the app wrote comes back as it was', () => {
    expect.assertions(1);
    const kept: KeptShopping = { items: [FLOUR, LEMON], unsent: { 1: 'taken' } };

    expect(keptShoppingOf(JSON.stringify(kept))).toEqual(kept);
  });

  it.each([null, '', '{', 'null', '7', '[]', '{"items":7,"unsent":7}', '{"unsent":null}'])(
    'Then %j is no list',
    saved => {
      expect.assertions(1);

      expect(keptShoppingOf(saved)).toEqual({ unsent: {} });
    },
  );

  it.each<[string, unknown]>([
    ['is nothing', null],
    ['is a word', 'flour'],
    ['has no id', { ...FLOUR, id: undefined }],
    ['has no name', { ...FLOUR, name: undefined }],
    ['has a status of its own', { ...FLOUR, status: 'lost' }],
    ['counts in a unit of its own', { ...FLOUR, unit: 'bucket' }],
  ])('Then a list whose line %s is not shown, and the ticks stay', (_case, line) => {
    expect.assertions(1);

    expect(keptShoppingOf(JSON.stringify({ items: [LEMON, line], unsent: { 2: 'taken' } }))).toEqual({
      unsent: { 2: 'taken' },
    });
  });

  it('Then only the ticks that can be sent stay', () => {
    expect.assertions(1);
    const unsent = { 1: 'taken', 2: 'to_buy', 3: 'to_check', 4: 'lost', five: 'taken' };

    expect(keptShoppingOf(JSON.stringify({ unsent })).unsent).toEqual({ 1: 'taken', 2: 'to_buy', 3: 'to_check' });
  });

  it('Then the lines are as the person left them, once they are known', () => {
    expect.assertions(2);

    expect(shoppingItemsOf({ unsent: { 1: 'taken' } })).toBeUndefined();
    expect(shoppingItemsOf({ items: [FLOUR, LEMON], unsent: { 1: 'taken', 9: 'taken' } })).toEqual([
      { ...FLOUR, status: 'taken' },
      LEMON,
    ]);
  });

  it('Then the ticks that arrived are forgotten, and the ones made or changed meanwhile are not', () => {
    expect.assertions(1);

    expect(unsentAfter({ 1: 'taken', 2: 'to_buy', 3: 'taken' }, { 1: 'taken', 2: 'taken' })).toEqual({
      2: 'to_buy',
      3: 'taken',
    });
  });
});
