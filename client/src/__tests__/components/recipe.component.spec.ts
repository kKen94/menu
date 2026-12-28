import { Location, ViewportScroller } from '@angular/common';
import type { TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { NavigationEnd, Router } from '@angular/router';
import { filter, firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Recipe } from '@models';
import { ScreenService } from '@services';
import { RECIPE_PAGE } from '../mocks/address.mock';
import { PHONE_LAYOUT, TOP_OF_HALVES } from '../mocks/layout.mock';
import { SAMPLE_RECIPE, SAMPLE_SUMMARY } from '../mocks/recipe.mock';
import { takeScreenAway, useFakeScreen } from '../support/fake-screen';
import { type OpenPage, openPage } from '../support/open-page';
import { find, textOf } from '../support/render';
import { ratedRecipe } from '../support/sample-recipe';

/**
 * Takes the request for the recipe, which has to be there, and only one.
 *
 * @param page - the page.
 * @returns the request.
 */
const recipeRequest = ({ http }: OpenPage): TestRequest => http.expectOne(`/api/recipes/${SAMPLE_RECIPE.id}`);

/**
 * Opens a recipe by its address, and answers for the api.
 *
 * @param recipe - the recipe the api answers with.
 * @returns the page, with the recipe.
 */
async function openRecipe(recipe: Recipe = SAMPLE_RECIPE): Promise<OpenPage> {
  const page = await openPage(RECIPE_PAGE, () => new Date('2026-12-27T19:00:00Z'));
  recipeRequest(page).flush(recipe);
  await page.settle();
  return page;
}

/**
 * Opens a recipe from the list, which already knows its title.
 *
 * @returns the page of the recipe, which waits for the rest.
 */
async function openFromList(): Promise<OpenPage> {
  const page = await openPage('/ricette');
  page.http.expectOne(({ url }) => url === '/api/recipes').flush({ recipes: [SAMPLE_SUMMARY], cuisines: [], tags: [] });
  await page.settle();
  await page.goTo(RECIPE_PAGE);
  await page.settle();
  return page;
}

const press = async (page: OpenPage, selector: string): Promise<void> => {
  find(page.element(), selector).click();
  await page.settle();
};
const texts = (page: OpenPage, selector: string): string[] =>
  [...page.element().querySelectorAll(selector)].map(textOf);

/**
 * Says which half of the recipe a phone shows.
 *
 * @param page - the page.
 * @returns the element of the half that is not hidden on a phone.
 */
const shownHalf = (page: OpenPage): string[] =>
  [...page.element().querySelectorAll('menu-recipe-ingredients, menu-recipe-steps')]
    .filter(half => !half.classList.contains('max-desk:hidden'))
    .map(half => half.localName);

describe('Given the page of a recipe', () => {
  beforeEach(() => {
    localStorage.clear();
    // The simulated browser lays nothing out, so it has nothing to scroll.
    vi.spyOn(window, 'scrollTo').mockReturnValue();
  });

  describe('When the person wants the screen to stay on', () => {
    afterEach(() => {
      takeScreenAway();
    });

    it('Then it does for as long as the recipe is open', async () => {
      expect.assertions(2);
      const browser = useFakeScreen();
      const page = await openRecipe();
      TestBed.inject(ScreenService).keepOn(true);
      await page.settle();

      expect(browser.locks.map(({ released }) => released)).toEqual([false]);

      await page.goTo('/ricette');
      await page.settle();

      expect(browser.locks.map(({ released }) => released)).toEqual([true]);
    });
  });

  describe('When it is opened by its address', () => {
    it('Then it says that it is loading, and then shows the whole recipe', async () => {
      expect.assertions(10);
      const page = await openPage(RECIPE_PAGE);

      expect(textOf(page.element())).toBe('Indietro Carico la ricetta');

      recipeRequest(page).flush(SAMPLE_RECIPE);
      await page.settle();

      expect(texts(page, 'h1')).toEqual(['Lemon pasta']);
      expect(texts(page, '[data-automation=tags]')).toEqual(['First course · Pasta']);
      expect(texts(page, '[data-automation=facts] .chip')).toEqual([
        'Italy',
        '25 min',
        'Allena: tecnica, gusto',
        'Linea della tradizione',
      ]);
      expect(texts(page, '[data-automation=time-note]')).toEqual(['10 minutes of work']);
      expect(texts(page, '[data-automation=proteins]')).toEqual([
        'Proteine a testa: circa 21 g in tutto, con ¾ di porzione di formaggi',
      ]);
      expect(texts(page, 'h2')).toEqual(['Cosa impari', 'Ingredienti', 'Passi', 'Com’è venuta?', 'Consigli', 'Fonti']);
      expect(texts(page, 'section .panel')).toEqual(['Leftovers They keep for a day.', 'No parsley? Use thyme.']);
      expect([...page.element().querySelectorAll('section a')].map(link => link.getAttribute('href'))).toEqual([
        'https://example.com/lemons',
      ]);
      expect(document.title).toBe('Lemon pasta · Menu');
    });

    it('Then a recipe that says only what it must leaves the rest out', async () => {
      expect.assertions(3);
      const { subtitle, cuisine, track, timeNote, lesson, proteinGrams: _, ...rest } = SAMPLE_RECIPE;

      const page = await openRecipe({ ...rest, tags: [], notes: [], sources: [], proteins: [] });

      expect(
        [subtitle, cuisine, track, timeNote, lesson, 'Proteine'].some(text =>
          textOf(page.element()).includes(text ?? ''),
        ),
      ).toBe(false);
      expect(texts(page, 'h2')).toEqual(['Ingredienti', 'Passi', 'Com’è venuta?']);
      expect(texts(page, '[data-automation=tags], .chip')).toEqual(['25 min', 'Allena: tecnica, gusto']);
    });

    it('Then a recipe that does not exist says so, and leads to the others', async () => {
      expect.assertions(3);
      const page = await openPage(RECIPE_PAGE);
      recipeRequest(page).flush(null, { status: 404, statusText: 'Not Found' });
      await page.settle();

      expect(texts(page, 'h1')).toEqual(['Ricetta non trovata']);
      expect(find(page.element(), 'a').getAttribute('href')).toBe('/ricette');
      expect(page.element().querySelector('menu-load-problem')).toBeNull();
    });

    it('Then a failure says why, and tries again', async () => {
      expect.assertions(2);
      const page = await openPage(RECIPE_PAGE);
      recipeRequest(page).error(new ProgressEvent('error'));
      await page.settle();

      expect(textOf(page.element().querySelector('[role=alert]'))).toContain('Non arrivo al server');

      await press(page, '[data-automation=retry]');
      recipeRequest(page).flush(SAMPLE_RECIPE);
      await page.settle();

      expect(texts(page, 'h1')).toEqual(['Lemon pasta']);
    });
  });

  describe('When it is opened from the list', () => {
    it('Then what the list knew is there at once, while the rest is on its way', async () => {
      expect.assertions(3);

      const page = await openFromList();

      expect(texts(page, 'h1')).toEqual(['Lemon pasta']);
      expect(page.element().querySelector('[data-automation=loading]')).not.toBeNull();

      recipeRequest(page).flush(SAMPLE_RECIPE);
      await page.settle();

      expect(page.element().querySelector('[data-automation=loading]')).toBeNull();
    });

    it('Then one that is gone does not keep the title the list had', async () => {
      expect.assertions(1);
      const page = await openFromList();

      recipeRequest(page).flush(null, { status: 404, statusText: 'Not Found' });
      await page.settle();

      expect(texts(page, 'h1')).toEqual(['Ricetta non trovata']);
    });

    it('Then «Indietro» goes back to it', async () => {
      expect.assertions(2);
      const page = await openFromList();
      const back = vi.spyOn(TestBed.inject(Location), 'back');

      await press(page, '[data-automation=back]');

      expect(back).toHaveBeenCalledOnce();
      expect(TestBed.inject(Location).path()).toBe('/ricette');
    });
  });

  it('Then «Indietro» of a recipe opened by its address leads to the list, and not out of the app', async () => {
    expect.assertions(2);
    const page = await openRecipe();
    const back = vi.spyOn(TestBed.inject(Location), 'back');
    const router = TestBed.inject(Router);
    const arrived = firstValueFrom(router.events.pipe(filter(event => event instanceof NavigationEnd)));

    find(page.element(), '[data-automation=back]').click();
    await arrived;

    expect(back).not.toHaveBeenCalled();
    expect(router.url).toBe('/ricette');
  });

  describe('When it is opened from a meal of the plan', () => {
    /**
     * Opens the recipe with something more in its address.
     *
     * @param params - what the address says of the meal.
     * @returns the page, with the recipe.
     */
    const openWith = async (params: string): Promise<OpenPage> => {
      const page = await openPage(`${RECIPE_PAGE}?${params}`);
      recipeRequest(page).flush(SAMPLE_RECIPE);
      await page.settle();
      return page;
    };

    it('Then it is for the servings of that meal, until the person chooses others', async () => {
      expect.assertions(2);
      const page = await openWith('porzioni=4');

      expect(texts(page, '[data-automation=servings], [data-automation=ingredients] li').slice(0, 2)).toEqual([
        '4 porzioni',
        'Pasta 360 g',
      ]);

      await press(page, '[data-automation=fewer]');

      expect(texts(page, '[data-automation=servings]')).toEqual(['3 porzioni']);
    });

    it('Then «Cucina» opens it on its steps, and the ingredients are a press away', async () => {
      expect.assertions(2);
      const page = await openWith('porzioni=2&vista=passi');

      expect(shownHalf(page)).toEqual(['menu-recipe-steps']);

      await press(page, '[data-automation=show-ingredients]');

      expect(shownHalf(page)).toEqual(['menu-recipe-ingredients']);
    });
  });

  it.each([
    ['with its words', { note: 'Less salt' }, 'Da rifare L’ultima volta, ieri Less salt'],
    ['without any', {}, 'Da rifare L’ultima volta, ieri'],
  ])('Then how it turned out the last time is at the top, %s', async (_case, given, text) => {
    expect.assertions(1);

    const page = await openRecipe(ratedRecipe({ day: '2026-12-26', rating: 'redo', ...given }));

    expect(texts(page, 'header [data-automation=last-time]')).toEqual([text]);
  });

  it('Then it can be put in the menu: the week looks for its place', async () => {
    expect.assertions(1);
    const page = await openRecipe();

    expect(find(page.element(), '[data-automation=plan]').getAttribute('href')).toBe('/settimana?ricetta=lemon-pasta');
  });

  describe('When the person cooks', () => {
    it('Then the ingredients follow the servings chosen', async () => {
      expect.assertions(2);
      const page = await openRecipe();

      expect(texts(page, '[data-automation=ingredients] li')[0]).toBe('Pasta 180 g');

      await press(page, '[data-automation=more]');

      expect(texts(page, '[data-automation=servings], [data-automation=ingredients] li').slice(0, 2)).toEqual([
        '3 porzioni',
        'Pasta 270 g',
      ]);
    });

    it('Then the steps done are ticked, until starting again', async () => {
      expect.assertions(3);
      const page = await openRecipe();

      for (const step of [1, 2, 3]) await press(page, `[aria-label="Passo ${step} fatto"]`);

      expect(texts(page, '[data-automation=steps-done]')).toEqual(['3 di 3 fatti']);
      expect(texts(page, '[data-automation=show-steps]')).toEqual(['Passi 3 di 3']);

      await press(page, '[data-automation=restart]');

      expect(texts(page, '[data-automation=steps-done]')).toEqual(['0 di 3 fatti']);
    });

    it('Then pressing the time of a step starts its timer, which the page of another recipe does not show', async () => {
      expect.assertions(3);
      const page = await openRecipe();

      expect(texts(page, '[data-automation=step-timer]')).toEqual(['8 min']);

      await press(page, '[data-automation=step-timer]');

      expect(texts(page, '[data-automation=step-timer]')).toEqual(['8:00']);

      await page.goTo('/ricette/pie');
      page.http.expectOne('/api/recipes/pie').flush({ ...SAMPLE_RECIPE, id: 'pie' });
      await page.settle();

      expect(texts(page, '[data-automation=step-timer]')).toEqual(['8 min']);
    });

    it('Then a step the recipe no longer has does not count', async () => {
      expect.assertions(1);
      const page = await openRecipe();
      await press(page, '[aria-label="Passo 3 fatto"]');

      document.dispatchEvent(new Event('visibilitychange'));
      await page.settle();
      recipeRequest(page).flush({ ...SAMPLE_RECIPE, steps: SAMPLE_RECIPE.steps.slice(0, 2) });
      await page.settle();

      expect(texts(page, '[data-automation=steps-done]')).toEqual(['0 di 2 fatti']);
    });
  });

  describe('When a phone shows it a half at a time', () => {
    /**
     * Lays the page out as a phone does, which the simulated browser does not: the tabs are right above
     * the two halves until the page scrolls, then they stay at the top (`PHONE_LAYOUT`).
     *
     * @param page - the page.
     * @returns the page's scroll: how far down it is, in pixels.
     */
    const layOut = (page: OpenPage): { at: number } => {
      const { HALVES, GAP, TABS_HEIGHT, STOP } = PHONE_LAYOUT;
      const scroll = { at: 0 };
      const viewport = TestBed.inject(ViewportScroller);
      vi.spyOn(viewport, 'getScrollPosition').mockImplementation(() => [0, scroll.at]);
      vi.spyOn(viewport, 'scrollToPosition').mockImplementation(([, y]) => {
        scroll.at = y;
      });
      const tabs = find(page.element(), '[aria-label="Cosa mostrare"]');
      const columns = find(page.element(), 'menu-recipe-steps').parentElement as HTMLElement;
      vi.spyOn(tabs, 'getBoundingClientRect').mockImplementation(
        () => new DOMRect(0, Math.max(STOP, HALVES - GAP - TABS_HEIGHT - scroll.at), 328, TABS_HEIGHT),
      );
      vi.spyOn(columns, 'getBoundingClientRect').mockImplementation(
        () => new DOMRect(0, HALVES - scroll.at, 328, 2000),
      );
      return scroll;
    };

    it('Then the ingredients come first, and the steps once the cooking has begun', async () => {
      expect.assertions(4);
      const page = await openRecipe();

      expect(shownHalf(page)).toEqual(['menu-recipe-ingredients']);
      expect(texts(page, '[aria-label="Cosa mostrare"] [aria-pressed=true]')).toEqual(['Ingredienti']);

      await press(page, '[aria-label="Passo 1 fatto"]');

      expect(shownHalf(page)).toEqual(['menu-recipe-steps']);

      await press(page, '[data-automation=show-ingredients]');

      expect(shownHalf(page)).toEqual(['menu-recipe-ingredients']);
    });

    it('Then nothing scrolls while the top of the recipe is in view', async () => {
      expect.assertions(1);
      const page = await openRecipe();
      const scroll = layOut(page);
      scroll.at = 100;

      await press(page, '[data-automation=show-steps]');

      expect(scroll.at).toBe(100);
    });

    it('Then whoever checks an ingredient comes back to the same step', async () => {
      expect.assertions(4);
      const page = await openRecipe();
      const scroll = layOut(page);
      await press(page, '[data-automation=show-steps]');
      scroll.at = 900;

      await press(page, '[data-automation=show-ingredients]');

      expect(scroll.at).toBe(TOP_OF_HALVES);

      await press(page, '[data-automation=show-steps]');

      expect(scroll.at).toBe(900);

      // Further down the ingredients this time, and then all the way up to the title.
      await press(page, '[data-automation=show-ingredients]');
      scroll.at = 500;
      await press(page, '[data-automation=show-steps]');
      await press(page, '[data-automation=show-ingredients]');

      expect(scroll.at).toBe(500);

      scroll.at = 0;
      await press(page, '[data-automation=show-steps]');

      expect(scroll.at).toBe(900);
    });
  });

  describe('When the page comes back into view, or the network does', () => {
    it.each([
      ['view', document, 'visibilitychange'],
      ['network', window, 'online'],
    ])('Then the recipe is brought up to date (%s)', async (_case, target, name) => {
      expect.assertions(2);
      const page = await openRecipe();

      target.dispatchEvent(new Event(name));
      await page.settle();

      expect(texts(page, 'h1')).toEqual(['Lemon pasta']);

      recipeRequest(page).flush({ ...SAMPLE_RECIPE, title: 'Lemon spaghetti' });
      await page.settle();

      expect(texts(page, 'h1')).toEqual(['Lemon spaghetti']);
    });

    it('Then when it cannot be, the recipe on hand stays, with a line that says so', async () => {
      expect.assertions(3);
      const page = await openRecipe();

      document.dispatchEvent(new Event('visibilitychange'));
      await page.settle();
      recipeRequest(page).error(new ProgressEvent('error'));
      await page.settle();

      expect(texts(page, 'menu-load-problem')).toEqual([
        'Non arrivo al server: vedi l’ultima versione caricata. Riprova',
      ]);
      expect(texts(page, '[data-automation=ingredients] li')).toHaveLength(3);

      await press(page, '[data-automation=retry]');
      recipeRequest(page).flush(SAMPLE_RECIPE);
      await page.settle();

      expect(page.element().querySelector('menu-load-problem')).toBeNull();
    });

    it('Then a page that goes out of view asks nothing', async () => {
      expect.assertions(1);
      const page = await openRecipe();
      vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');

      document.dispatchEvent(new Event('visibilitychange'));
      await page.settle();
      page.http.expectNone(({ url }) => url.startsWith('/api/recipes'));

      expect(texts(page, 'h1')).toEqual(['Lemon pasta']);
    });
  });
});
