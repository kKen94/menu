import type { TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CONSTANTS } from '@constants';
import type { RecipeSummary } from '@models';
import { type OpenPage, openPage } from '../support/open-page';
import { find, textOf } from '../support/render';
import { SAMPLE_SUMMARY } from '../support/sample-recipe';

const PIE: RecipeSummary = { ...SAMPLE_SUMMARY, id: 'apple-pie', title: 'Apple pie' };

/**
 * What the api answers to the list.
 *
 * @param recipes - the recipes that meet the filters.
 * @returns the answer: the cuisines and the tags are the whole book's, whatever the filters.
 */
const listOf = (...recipes: RecipeSummary[]): object => ({
  recipes,
  cuisines: ['Italy', 'Japan'],
  tags: ['First course', 'Pasta'],
});

/**
 * Takes the request for the list, which has to be there, and only one.
 *
 * @param page - the page.
 * @returns the request.
 */
const listRequest = ({ http }: OpenPage): TestRequest => http.expectOne(({ url }) => url === '/api/recipes');

/**
 * Opens Ricette, and answers for the api.
 *
 * @param url - the page's address.
 * @param recipes - the recipes the api answers with.
 * @returns the page, with its list.
 */
async function openList(url = '/ricette', recipes = [SAMPLE_SUMMARY, PIE]): Promise<OpenPage> {
  const page = await openPage(url);
  listRequest(page).flush(listOf(...recipes));
  await page.settle();
  return page;
}

/**
 * Finds a button of the page by the text on it.
 *
 * @param page - the page.
 * @param label - the text.
 * @returns the button.
 */
function button(page: OpenPage, label: string): HTMLButtonElement {
  const found = [...page.element().querySelectorAll('button')].find(({ textContent }) => textContent.trim() === label);
  if (!found) throw new Error(`No button reads '${label}'.`);
  return found;
}

/**
 * Types in the search, in place of what was there.
 *
 * @param page - the page.
 * @param text - the text.
 * @returns the field.
 */
function typeWords(page: OpenPage, text: string): HTMLInputElement {
  const field = find(page.element(), 'menu-search-field input') as HTMLInputElement;
  field.focus();
  field.value = text;
  field.dispatchEvent(new Event('input'));
  return field;
}

const titlesOf = (page: OpenPage): string[] => [...page.element().querySelectorAll('menu-recipe-card h2')].map(textOf);
const countOf = (page: OpenPage): string => textOf(page.element().querySelector('[data-automation=count]'));

describe('Given the page Ricette', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  describe('When it opens', () => {
    it('Then it says that it is loading, and then lists the recipes', async () => {
      expect.assertions(4);
      const page = await openPage('/ricette');

      expect(textOf(page.element().querySelector('[data-automation=loading]'))).toBe('Carico le ricette');

      listRequest(page).flush(listOf(SAMPLE_SUMMARY, PIE));
      await page.settle();

      expect(titlesOf(page)).toEqual(['Lemon pasta', 'Apple pie']);
      expect(countOf(page)).toBe('2 ricette');
      expect(page.element().querySelector('[data-automation=loading], [data-automation=clear]')).toBeNull();
    });

    it('Then the filters in the address are in use', async () => {
      expect.assertions(4);
      const page = await openPage(
        '/ricette?cerca=lemon&cucina=Italy&tipo=Pasta&minuti=30&per=for_two&allena=hands&stato=made',
      );
      const request = listRequest(page);

      expect(request.request.urlWithParams).toBe(
        '/api/recipes?words=lemon&cuisine=Italy&tag=Pasta&maxMinutes=30&audience=for_two&stimulus=hands&status=made',
      );

      request.flush(listOf(SAMPLE_SUMMARY));
      await page.settle();

      expect([...page.element().querySelectorAll('[aria-pressed=true]')].map(textOf)).toEqual([
        'Italy',
        'Pasta',
        'Fino a 30 min',
        'Per due',
        'Tecnica',
        'Fatte',
      ]);
      expect((find(page.element(), 'menu-search-field input') as HTMLInputElement).value).toBe('lemon');
      expect(countOf(page)).toBe('1 ricetta');
    });

    it('Then an empty book says how it fills', async () => {
      expect.assertions(2);

      const page = await openList('/ricette', []);
      const empty = find(page.element(), '[data-automation=empty]');

      expect(textOf(empty)).toBe('Il ricettario è ancora vuoto Le ricette scritte dalla chat compaiono qui.');
      expect(empty.querySelector('button')).toBeNull();
    });
  });

  describe('When a filter is chosen', () => {
    it('Then the recipes of before stay, faded, until the new ones arrive', async () => {
      expect.assertions(6);
      const page = await openList();

      button(page, 'Japan').click();
      await page.settle();

      expect(titlesOf(page)).toEqual(['Lemon pasta', 'Apple pie']);
      expect(find(page.element(), 'section ul').classList.contains('opacity-50')).toBe(true);
      expect(page.element().querySelector('[data-automation=waiting]')).not.toBeNull();

      const request = listRequest(page);
      request.flush(listOf(PIE));
      await page.settle();

      expect(request.request.urlWithParams).toBe('/api/recipes?cuisine=Japan');
      expect(titlesOf(page)).toEqual(['Apple pie']);
      expect(page.element().querySelector('[data-automation=waiting], .opacity-50')).toBeNull();
    });

    it('Then the address holds it, in place of the one of before', async () => {
      expect.assertions(3);
      const page = await openList();
      const { router, replaced } = watchAddress();

      button(page, 'Japan').click();
      await page.settle();

      expect(router.url).toBe('/ricette?cucina=Japan');

      button(page, 'Japan').click();
      await page.settle();

      expect(router.url).toBe('/ricette');
      expect(replaced()).toEqual([true, true]);
    });

    it('Then with no recipe left the way out is to take the filters off', async () => {
      expect.assertions(4);
      const page = await openList('/ricette?cucina=Japan', []);

      expect(textOf(page.element().querySelector('[data-automation=empty] h2'))).toBe('Nessuna ricetta così');
      expect(countOf(page)).toBe('Nessuna ricetta');

      button(page, 'Togli i filtri').click();
      await page.settle();

      expect(TestBed.inject(Router).url).toBe('/ricette');
      expect(document.activeElement?.getAttribute('aria-label')).toBe('Ricette trovate');
    });
  });

  describe('When the person searches', () => {
    it('Then the api is asked once the typing pauses', async () => {
      expect.assertions(4);
      const page = await openList();
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      const follow = async (milliseconds: number): Promise<void> => {
        TestBed.tick();
        await vi.advanceTimersByTimeAsync(milliseconds);
        TestBed.tick();
      };

      typeWords(page, 'lem');
      await follow(CONSTANTS.SEARCH_WAIT_MS - 1);
      const field = typeWords(page, 'lemon ');
      await follow(CONSTANTS.SEARCH_WAIT_MS - 1);
      page.http.expectNone(({ url }) => url === '/api/recipes');

      expect(page.element().querySelector('[data-automation=waiting]')).not.toBeNull();

      await follow(1);

      expect(listRequest(page).request.urlWithParams).toBe('/api/recipes?words=lemon');
      expect(TestBed.inject(Router).url).toBe('/ricette?cerca=lemon');
      // The space just typed is still there: the next word follows it.
      expect(field.value).toBe('lemon ');
    });

    it('Then leaving the field asks at once, and shows the words in use', async () => {
      expect.assertions(2);
      const page = await openList();

      const field = typeWords(page, ' lemon ');
      field.blur();
      await page.settle();

      expect(listRequest(page).request.urlWithParams).toBe('/api/recipes?words=lemon');
      expect(field.value).toBe('lemon');
    });

    it('Then leaving the field as it was asks nothing', async () => {
      expect.assertions(1);
      const page = await openList();

      const field = find(page.element(), 'menu-search-field input');
      field.focus();
      field.blur();
      await page.settle();
      page.http.expectNone(({ url }) => url === '/api/recipes');

      expect(TestBed.inject(Router).url).toBe('/ricette');
    });

    it('Then sending it goes to the results, and does not open another page', async () => {
      expect.assertions(3);
      const page = await openList();
      typeWords(page, 'lemon');
      const sent = new SubmitEvent('submit', { cancelable: true });

      find(page.element(), 'form').dispatchEvent(sent);
      await page.settle();

      expect(sent.defaultPrevented).toBe(true);
      expect(document.activeElement?.getAttribute('aria-label')).toBe('Ricette trovate');
      expect(listRequest(page).request.urlWithParams).toBe('/api/recipes?words=lemon');
    });
  });

  describe('When the page comes back into view, or the network does', () => {
    it.each([
      ['view', document, 'visibilitychange'],
      ['network', window, 'online'],
    ])('Then the list is brought up to date (%s)', async (_case, target, name) => {
      expect.assertions(3);
      const page = await openList();

      target.dispatchEvent(new Event(name));
      await page.settle();

      expect(titlesOf(page)).toHaveLength(2);
      expect(page.element().querySelector('.opacity-50')).toBeNull();

      listRequest(page).flush(listOf(PIE));
      await page.settle();

      expect(titlesOf(page)).toEqual(['Apple pie']);
    });

    it('Then a page that goes out of view asks nothing', async () => {
      expect.assertions(1);
      const page = await openList();
      vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');

      document.dispatchEvent(new Event('visibilitychange'));
      await page.settle();
      page.http.expectNone(({ url }) => url === '/api/recipes');

      expect(titlesOf(page)).toHaveLength(2);
    });
  });

  describe('When the list does not load', () => {
    it('Then the page says why, and tries again', async () => {
      expect.assertions(3);
      const page = await openPage('/ricette');
      listRequest(page).error(new ProgressEvent('error'));
      await page.settle();

      expect(textOf(page.element().querySelector('[role=alert]'))).toContain('Non arrivo al server');

      button(page, 'Riprova').click();
      await page.settle();

      expect(textOf(page.element().querySelector('[data-automation=retry]'))).toBe('Riprovo…');

      listRequest(page).flush(listOf(PIE));
      await page.settle();

      expect(titlesOf(page)).toEqual(['Apple pie']);
    });

    it('Then the recipes on hand stay when they are the ones of the filters, with a line that says so', async () => {
      expect.assertions(2);
      const page = await openList();

      document.dispatchEvent(new Event('visibilitychange'));
      await page.settle();
      listRequest(page).flush(null, { status: 401, statusText: 'Unauthorized' });
      await page.settle();

      expect(titlesOf(page)).toHaveLength(2);
      expect(textOf(page.element().querySelector('menu-load-problem'))).toBe(
        'L’accesso è scaduto: vedi l’ultima versione caricata. Entra di nuovo',
      );
    });

    it('Then the recipes of the filters before go: they are not what was asked for', async () => {
      expect.assertions(2);
      const page = await openList();

      button(page, 'Japan').click();
      await page.settle();
      listRequest(page).flush(null, { status: 500, statusText: 'Internal Server Error' });
      await page.settle();

      expect(titlesOf(page)).toEqual([]);
      expect(textOf(page.element().querySelector('[role=alert]'))).toContain('Qualcosa non ha funzionato');
    });
  });
});

/**
 * Follows the addresses the page goes to.
 *
 * @returns the router, and whether each of its navigations took the place of the address before.
 */
function watchAddress(): { router: Router; replaced: () => (boolean | undefined)[] } {
  const router = TestBed.inject(Router);
  const navigate = vi.spyOn(router, 'navigate');
  return { router, replaced: () => navigate.mock.calls.map(([, extras]) => extras?.replaceUrl) };
}
