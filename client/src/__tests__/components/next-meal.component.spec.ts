import { beforeEach, describe, expect, it } from 'vitest';
import type { RecipeSummary, ShoppingItem } from '@models';
import { MONDAY } from '../mocks/day.mock';
import { PASTA, SALAD } from '../mocks/dish.mock';
import { FOR_PASTA } from '../mocks/shopping.mock';
import { type OpenPage, openPage } from '../support/open-page';
import { answer, textsOf } from '../support/page-actions';
import { find } from '../support/render';
import { dish, planned, samplePlan } from '../support/sample-plan';
import { shoppingItem } from '../support/sample-shopping';

/**
 * Opens Oggi with a dinner to cook.
 *
 * @param dishes - what is for dinner, the main dish first.
 * @param items - the lines of the shopping list.
 * @returns the page.
 */
async function openDinner(dishes: RecipeSummary[], ...items: ShoppingItem[]): Promise<OpenPage> {
  const page = await openPage('/oggi', () => new Date('2026-12-28T17:00:00Z'));
  await answer(page, '/api/plan', samplePlan({ [MONDAY]: { dinner: planned(3, ...dishes) } }));
  await answer(page, '/api/shopping', { items });
  return page;
}

const hrefOf = (page: OpenPage, selector: string): string | null => find(page.element(), selector).getAttribute('href');

describe('Given the meal to cook next', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('Then it says what it is and when, and leads to its steps and to its ingredients', async () => {
    expect.assertions(5);

    const page = await openDinner([PASTA]);

    expect(textsOf(page, 'menu-next-meal')).toEqual([
      'Prossimo pasto · oggi a cena Lemon pasta Creamy without cream Italy 25 min Per 3 Cucina Ingredienti',
    ]);
    expect(find(page.element(), 'menu-next-meal section').getAttribute('aria-labelledby')).toBe('next-meal');
    expect(textsOf(page, '[data-automation=facts] span')).toEqual(['Italy', '25 min', 'Per 3']);
    expect(hrefOf(page, '[data-automation=cook]')).toBe('/ricette/lemon-pasta?porzioni=3&vista=passi');
    expect(hrefOf(page, '[data-automation=ingredients]')).toBe('/ricette/lemon-pasta?porzioni=3');
  });

  it('Then its side dishes are there, each with its recipe', async () => {
    expect.assertions(2);

    const page = await openDinner([{ ...PASTA, subtitle: undefined }, SALAD, dish('apple-pie')]);

    expect(textsOf(page, 'menu-next-meal')).toEqual([
      'Prossimo pasto · oggi a cena Lemon pasta Italy 25 min Per 3 Con Green salad , Apple pie Cucina Ingredienti',
    ]);
    expect(hrefOf(page, 'menu-next-meal a')).toBe('/ricette/green-salad?porzioni=3');
  });

  it.each<[string, ShoppingItem[], string[]]>([
    [
      'some of its things are still to buy',
      [
        shoppingItem({ id: 1, recipe: FOR_PASTA }),
        shoppingItem({ id: 2, recipe: { ...FOR_PASTA, id: 'green-salad' } }),
      ],
      ['Mancano ancora 2 cose della spesa'],
    ],
    [
      'only one is, because the others are taken, or at home, or for something else',
      [
        shoppingItem({ id: 1, recipe: FOR_PASTA }),
        shoppingItem({ id: 2, recipe: FOR_PASTA, status: 'taken' }),
        shoppingItem({ id: 3, recipe: FOR_PASTA, status: 'to_check' }),
        shoppingItem({ id: 4, recipe: { ...FOR_PASTA, id: 'leek-soup' } }),
        shoppingItem({ id: 5 }),
      ],
      ['Manca ancora 1 cosa della spesa'],
    ],
    ['nothing is', [shoppingItem({ id: 1, recipe: FOR_PASTA, status: 'taken' })], []],
  ])('Then when %s, it says so', async (_case, items, texts) => {
    expect.assertions(1);

    const page = await openDinner([PASTA, SALAD], ...items);

    expect(textsOf(page, '[data-automation=missing][href="/spesa"]')).toEqual(texts);
  });
});
