import { beforeEach, describe, expect, it } from 'vitest';
import type { ShoppingItem } from '@models';
import { type OpenPage, openPage } from '../support/open-page';
import { answer, countAsked, lose, press, textsOf } from '../support/page-actions';
import { find, textOf } from '../support/render';
import { dish, planned, samplePlan } from '../support/sample-plan';
import { FOR_PASTA, shoppingItem } from '../support/sample-shopping';

const PLAN = samplePlan({
  '2026-12-28': { lunch: planned(1, dish('lemon-pasta')), dinner: planned(2, dish('leek-soup')) },
  '2026-12-30': { dinner: planned(2, dish('lemon-pasta')) },
});
const PASTA_LISTED = shoppingItem({ id: 1, recipe: { ...FOR_PASTA, servings: 3 } });
const SOUP_LISTED = shoppingItem({ id: 2, recipe: { id: 'leek-soup', title: 'Leek soup', servings: 2 } });

/**
 * Opens the week of 28 December on its first morning, up to the shopping list.
 *
 * @param plan - the week.
 * @returns the page, which waits for the list.
 */
async function openWeek(plan = PLAN): Promise<OpenPage> {
  const page = await openPage('/settimana', () => new Date('2026-12-28T08:00:00Z'));
  await answer(page, '/api/plan', plan);
  return page;
}

const list = (page: OpenPage, ...items: ShoppingItem[]): Promise<unknown[]> => answer(page, '/api/shopping', { items });
const recipes = (page: OpenPage): string[] => textsOf(page, 'menu-week-shopping [data-automation=recipe]');
const wanted = (page: OpenPage): string[] =>
  textsOf(page, 'menu-week-shopping [data-automation=recipe][aria-pressed=true]').map(
    text => /^Lemon pasta|^Leek soup/.exec(text)?.[0] ?? text,
  );
const foot = (page: OpenPage): string => textOf(find(page.element(), 'menu-week-shopping section > div:last-child'));

describe('Given the shopping of the week', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('Then every recipe still to cook is there once, for all its servings, and to buy unless the list has it', async () => {
    expect.assertions(3);
    const page = await openWeek();
    await list(page, { ...PASTA_LISTED, recipe: { ...FOR_PASTA, servings: 2 } }, SOUP_LISTED);

    expect(recipes(page)).toEqual([
      'Lemon pasta Lun 28 a pranzo, Mer 30 a cena · per 3 · nella spesa è per 2',
      'Leek soup Lun 28 a cena · per 2 · già nella spesa',
    ]);
    expect(wanted(page)).toEqual(['Lemon pasta']);
    expect(foot(page)).toBe('Metti nella spesa: 1 ricetta');
  });

  it('Then one button puts what they need in the list, and leads there', async () => {
    expect.assertions(5);
    const page = await openWeek();
    await list(page);

    expect(foot(page)).toBe('Metti nella spesa: 2 ricette');

    await press(page, '[data-automation=shop]');

    await expect(answer(page, '/api/shopping/recipes', { items: [PASTA_LISTED, SOUP_LISTED] })).resolves.toEqual([
      'PUT',
      '/api/shopping/recipes',
      {
        recipes: [
          { id: 'lemon-pasta', servings: 3 },
          { id: 'leek-soup', servings: 2 },
        ],
      },
    ]);
    expect(foot(page)).toBe('Aggiunte 2 ricette Vai alla spesa');
    expect(find(page.element(), '[data-automation=to-list]').getAttribute('href')).toBe('/spesa');
    // The button is gone: its part of the page takes the keyboard's place.
    expect(document.activeElement?.getAttribute('aria-labelledby')).toBe('week-shopping');
  });

  it('Then what the person says of a recipe wins over a list that arrives later', async () => {
    expect.assertions(4);
    const page = await openWeek();

    await press(page, '[data-automation=recipe]', 0);
    await press(page, '[data-automation=recipe]', 1);
    await press(page, '[data-automation=recipe]', 1);
    await list(page, SOUP_LISTED);

    expect(wanted(page)).toEqual(['Leek soup']);

    await press(page, '[data-automation=shop]');
    await expect(answer(page, '/api/shopping/recipes', { items: [SOUP_LISTED] })).resolves.toContainEqual({
      recipes: [{ id: 'leek-soup', servings: 2 }],
    });
    // The other one was left out only that time.
    expect(foot(page)).toBe('Metti nella spesa: 1 ricetta Aggiunta 1 ricetta Vai alla spesa');
    expect(wanted(page)).toEqual(['Lemon pasta']);
  });

  it('Then with every recipe in the list already, it leads there', async () => {
    expect.assertions(1);
    const page = await openWeek();
    await list(page, PASTA_LISTED, SOUP_LISTED);

    expect(foot(page)).toBe('Vai alla spesa');
  });

  it('Then with nothing left to cook there is nothing to choose', async () => {
    expect.assertions(1);
    const page = await openWeek(samplePlan());
    await list(page);

    expect(textsOf(page, 'menu-week-shopping')).toEqual([
      'Spesa della settimana Non c’è più niente da cucinare in questa settimana.',
    ]);
  });

  it('Then a second press does nothing while the first is on its way', async () => {
    expect.assertions(2);
    const page = await openWeek();
    await list(page);

    await press(page, '[data-automation=shop]');
    await press(page, '[data-automation=shop]');

    expect(find(page.element(), '[data-automation=shop]').getAttribute('aria-disabled')).toBe('true');
    await expect(countAsked(page, '/api/shopping/recipes')).resolves.toBe(1);
  });

  it('Then what does not get through says so, and is tried again', async () => {
    expect.assertions(2);
    const page = await openWeek();
    await list(page);
    await press(page, '[data-automation=shop]');
    await lose(page, '/api/shopping/recipes');

    expect(textsOf(page, 'menu-week-shopping menu-load-problem')).toEqual([
      'Non arrivo al server: la spesa è rimasta com’era. Riprova',
    ]);

    await press(page, 'menu-week-shopping [data-automation=retry]');
    await answer(page, '/api/shopping/recipes', { items: [PASTA_LISTED, SOUP_LISTED] });

    expect(textsOf(page, 'menu-week-shopping menu-load-problem')).toEqual([]);
  });
});
