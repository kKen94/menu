import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ShoppingItem } from '@models';
import { type OpenPage, openPage } from '../support/open-page';
import { find, textOf } from '../support/render';
import { SAMPLE_RECIPE } from '../support/sample-recipe';
import { FOR_PASTA, shoppingItem } from '../support/sample-shopping';

const FLOUR = shoppingItem({ id: 1, recipe: FOR_PASTA });
const LEMON = shoppingItem({ id: 2, name: 'Lemon', aisle: 'produce' });

/**
 * Answers the request about the shopping list with the whole of it, as the api always does.
 *
 * @param page - the page of the recipe.
 * @param items - the lines.
 * @returns what was asked: the method, the address and the body.
 */
async function answer(page: OpenPage, ...items: ShoppingItem[]): Promise<unknown[]> {
  await page.settle();
  const asked = page.http.expectOne(({ url }) => url.startsWith('/api/shopping'));
  asked.flush({ items });
  await page.settle();
  return [asked.request.method, asked.request.url, asked.request.body as unknown];
}

/**
 * Opens the page of a recipe, and answers for the api.
 *
 * @param items - the lines of the shopping list.
 * @returns the page.
 */
async function openRecipe(...items: ShoppingItem[]): Promise<OpenPage> {
  const page = await openPage('/ricette/lemon-pasta');
  page.http.expectOne('/api/recipes/lemon-pasta').flush(SAMPLE_RECIPE);
  // The recipe comes first: the list is asked for by a part of its page.
  await page.settle();
  await answer(page, ...items);
  return page;
}

const press = async (page: OpenPage, automation: string): Promise<void> => {
  const button = find(page.element(), `[data-automation=${automation}]`);
  button.focus();
  button.click();
  await page.settle();
};
const shopping = (page: OpenPage): string => textOf(find(page.element(), 'menu-recipe-shopping'));

describe('Given the shopping of a recipe', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('Then its ingredients go in the list for the servings chosen, and the page says that they are there', async () => {
    expect.assertions(5);
    const page = await openRecipe(LEMON);

    expect(shopping(page)).toBe('Metti nella spesa');

    await press(page, 'more');
    await press(page, 'shop');

    await expect(answer(page, LEMON, { ...FLOUR, recipe: { ...FOR_PASTA, servings: 3 } })).resolves.toEqual([
      'PUT',
      '/api/shopping/recipes/lemon-pasta',
      { servings: 3 },
    ]);
    expect(shopping(page)).toBe('Nella spesa Togli');
    expect(find(page.element(), '[data-automation=listed]').getAttribute('href')).toBe('/spesa');
    // The button that was pressed is gone: what held it takes the keyboard's place.
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Spesa');
  });

  it('Then when the servings change, the ones in the list can follow', async () => {
    expect.assertions(3);
    const page = await openRecipe(FLOUR);

    await press(page, 'more');

    expect(shopping(page)).toBe('Nella spesa per 2 Cambia: per 3 Togli');

    await press(page, 'shop');

    await expect(answer(page, { ...FLOUR, recipe: { ...FOR_PASTA, servings: 3 } })).resolves.toContainEqual({
      servings: 3,
    });
    expect(shopping(page)).toBe('Nella spesa Togli');
  });

  it('Then they can be taken out', async () => {
    expect.assertions(2);
    const page = await openRecipe(FLOUR);

    await press(page, 'unshop');

    await expect(answer(page)).resolves.toEqual(['DELETE', '/api/shopping/recipes/lemon-pasta', null]);
    expect(shopping(page)).toBe('Metti nella spesa');
  });

  it('Then a second press does nothing while the first is on its way', async () => {
    expect.assertions(3);
    const page = await openRecipe();

    await press(page, 'shop');
    await press(page, 'shop');

    expect(find(page.element(), '[data-automation=shop]').getAttribute('aria-disabled')).toBe('true');
    await expect(answer(page, FLOUR)).resolves.toContain('PUT');
    expect(page.http.match(({ url }) => url.startsWith('/api/shopping'))).toEqual([]);
  });

  it('Then a change that does not get through says so, and is tried again as it was', async () => {
    expect.assertions(3);
    const page = await openRecipe(FLOUR);
    await press(page, 'unshop');
    page.http.expectOne('/api/shopping/recipes/lemon-pasta').error(new ProgressEvent('error'));
    await page.settle();

    expect(shopping(page)).toBe('Nella spesa Togli Non arrivo al server: la spesa è rimasta com’era. Riprova');

    await press(page, 'retry');

    await expect(answer(page)).resolves.toContain('DELETE');
    expect(shopping(page)).toBe('Metti nella spesa');
  });

  it.each([
    ['the page comes back into view', document, 'visibilitychange'],
    ['the network comes back', window, 'online'],
  ])('Then it follows the list when %s', async (_case, target, name) => {
    expect.assertions(1);
    const page = await openRecipe();

    target.dispatchEvent(new Event(name));
    await answer(page, FLOUR);

    expect(shopping(page)).toBe('Nella spesa Togli');
  });

  it('Then a page that goes out of view asks nothing', async () => {
    expect.assertions(1);
    const page = await openRecipe();
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');

    document.dispatchEvent(new Event('visibilitychange'));
    await page.settle();

    expect(page.http.match(({ url }) => url.startsWith('/api/shopping'))).toEqual([]);
  });
});
