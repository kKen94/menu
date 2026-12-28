import { afterEach, describe, expect, it, vi } from 'vitest';
import { CONSTANTS } from '@constants';
import type { RecipeSummary } from '@models';
import { MONDAY } from '../mocks/day.mock';
import { PASTA, SOUP_TO_REDO } from '../mocks/dish.mock';
import { type OpenPage, openPage } from '../support/open-page';
import { answer, countAsked, lose, press, textsOf } from '../support/page-actions';
import { find } from '../support/render';
import { planned, samplePlan } from '../support/sample-plan';

const listOf = (...recipes: RecipeSummary[]): object => ({ recipes, cuisines: [], tags: [] });

/**
 * Opens the page of a meal, which has a pasta already, up to its recipes to choose from.
 *
 * @returns the page, which waits for the recipes.
 */
async function openMeal(): Promise<OpenPage> {
  const page = await openPage(`/settimana/${MONDAY}/pranzo`);
  await answer(page, '/api/plan', samplePlan({ [MONDAY]: { lunch: planned(1, PASTA) } }));
  return page;
}

/**
 * Types in the search, in place of what was there.
 *
 * @param page - the page.
 * @param text - the text.
 */
function typeWords(page: OpenPage, text: string): void {
  const field = find(page.element(), 'menu-recipe-choices input') as HTMLInputElement;
  field.value = text;
  field.dispatchEvent(new Event('input'));
}

const choices = (page: OpenPage): string[] => textsOf(page, '[data-automation=choice]');

describe('Given the recipes to choose from', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('Then it says that they are loading, and then lists them, with the ones chosen already pressed', async () => {
    expect.assertions(4);
    const page = await openMeal();

    expect(textsOf(page, 'menu-recipe-choices [data-automation=loading]')).toEqual(['Carico le ricette']);
    await expect(answer(page, '/api/recipes', listOf(PASTA, SOUP_TO_REDO))).resolves.toEqual([
      'GET',
      '/api/recipes',
      null,
    ]);
    // How a recipe turned out the last time helps to choose it, or not.
    expect(choices(page)).toEqual(['Lemon pasta Italy · 25 min', 'Leek soup France · 1 h · Da rifare']);
    expect(textsOf(page, '[data-automation=choice][aria-pressed=true]')).toEqual(['Lemon pasta Italy · 25 min']);
  });

  it('Then the search waits for a pause in the typing, and the recipes of before stay meanwhile', async () => {
    expect.assertions(5);
    const page = await openMeal();
    await answer(page, '/api/recipes', listOf(PASTA, SOUP_TO_REDO));
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const follow = async (milliseconds: number): Promise<number> => {
      const settled = page.settle();
      await vi.advanceTimersByTimeAsync(milliseconds);
      await settled;
      return page.http.match(({ urlWithParams }) => urlWithParams === '/api/recipes?words=lee').length;
    };

    typeWords(page, 'le');

    await expect(follow(CONSTANTS.SEARCH_WAIT_MS - 1)).resolves.toBe(0);

    typeWords(page, ' lee ');

    await expect(follow(CONSTANTS.SEARCH_WAIT_MS - 1)).resolves.toBe(0);
    await expect(follow(CONSTANTS.SEARCH_WAIT_MS)).resolves.toBe(1);
    expect(choices(page)).toHaveLength(2);
    expect(find(page.element(), 'menu-recipe-choices ul').getAttribute('aria-busy')).toBe('true');
  });

  it('Then a search that is sent does not wait, and one that finds nothing can be cleared', async () => {
    expect.assertions(5);
    const page = await openMeal();
    await answer(page, '/api/recipes', listOf(PASTA, SOUP_TO_REDO));

    typeWords(page, 'durian');
    find(page.element(), 'menu-recipe-choices form').dispatchEvent(new Event('submit'));

    await expect(answer(page, '/api/recipes', listOf())).resolves.toContain('/api/recipes?words=durian');
    expect(textsOf(page, '[data-automation=empty] h2')).toEqual(['Nessuna ricetta così']);

    await press(page, '[data-automation=clear]');

    await expect(answer(page, '/api/recipes', listOf(PASTA, SOUP_TO_REDO))).resolves.toContain('/api/recipes');
    expect(choices(page)).toHaveLength(2);
    expect((find(page.element(), 'menu-recipe-choices input') as HTMLInputElement).value).toBe('');
  });

  it('Then a failure says why, tries again, and the next one leaves the recipes there', async () => {
    expect.assertions(3);
    const page = await openMeal();
    await lose(page, '/api/recipes');

    expect(textsOf(page, 'menu-recipe-choices [role=alert] h2')).toEqual(['Non arrivo al server']);

    await press(page, 'menu-recipe-choices [data-automation=retry]');
    await answer(page, '/api/recipes', listOf(PASTA));
    typeWords(page, 'soup');
    find(page.element(), 'menu-recipe-choices form').dispatchEvent(new Event('submit'));
    await lose(page, '/api/recipes');

    expect(textsOf(page, 'menu-recipe-choices menu-load-problem')).toEqual([
      'Non arrivo al server: vedi le ricette già caricate. Riprova',
    ]);
    expect(choices(page)).toEqual(['Lemon pasta Italy · 25 min']);
  });

  it('Then opened again for another meal, it does not show what was searched for the one before', async () => {
    expect.assertions(3);
    const page = await openMeal();
    await answer(page, '/api/recipes', listOf(PASTA));
    typeWords(page, 'soup');
    find(page.element(), 'menu-recipe-choices form').dispatchEvent(new Event('submit'));
    await answer(page, '/api/recipes', listOf(SOUP_TO_REDO));

    await page.goTo(`/settimana/${MONDAY}/cena`);
    await page.settle();

    expect(choices(page)).toEqual([]);
    await expect(answer(page, '/api/recipes', listOf(PASTA, SOUP_TO_REDO))).resolves.toContain('/api/recipes');
    expect(choices(page)).toHaveLength(2);
  });

  it('Then the recipe chosen stays under the finger, when the dishes above become one more', async () => {
    expect.assertions(1);
    const page = await openMeal();
    await answer(page, '/api/recipes', listOf(PASTA, SOUP_TO_REDO));
    const soup = page.element().querySelectorAll<HTMLElement>('[data-automation=choice]')[1] as HTMLElement;
    vi.spyOn(soup, 'getBoundingClientRect')
      .mockReturnValueOnce(new DOMRect(0, 500, 300, 60))
      .mockReturnValue(new DOMRect(0, 555, 300, 60));
    vi.spyOn(window, 'scrollY', 'get').mockReturnValue(900);
    const scrollBy = vi.spyOn(window, 'scrollBy').mockReturnValue();

    soup.click();
    await countAsked(page, '/api/plan/meals');

    expect(scrollBy.mock.calls).toEqual([[0, 55]]);
  });
});
