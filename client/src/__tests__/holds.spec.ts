import { TestBed } from '@angular/core/testing';
import { provideServiceWorker } from '@angular/service-worker';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ShoppingAddComponent } from '@components';
import type { Outcome } from '@models';
import { MEALS_URL, RECIPE_URL } from './mocks/address.mock';
import { MONDAY } from './mocks/day.mock';
import { PASTA_ALONE } from './mocks/dish.mock';
import { PASTA_ON_MONDAY } from './mocks/plan.mock';
import { isAppHeld } from './support/holds';
import { type OpenPage, openPage } from './support/open-page';
import { answer, lose, press } from './support/page-actions';
import { find } from './support/render';
import { ratedRecipe } from './support/sample-recipe';

const MORNING = (): Date => new Date('2026-12-28T08:00:00Z');

/**
 * Opens a page of the app, and answers for the api.
 *
 * @param url - its address.
 * @param answers - what the api answers with, by address.
 * @returns the page.
 */
async function open(url: string, answers: Record<string, object>): Promise<OpenPage> {
  const page = await openPage(url, MORNING);
  for (const [path, body] of Object.entries(answers)) await answer(page, path, body);
  return page;
}

const openRecipe = (...outcomes: Outcome[]): Promise<OpenPage> =>
  open('/ricette/lemon-pasta', { [RECIPE_URL]: ratedRecipe(...outcomes), '/api/shopping': { items: [] } });
const openWeek = (): Promise<OpenPage> =>
  open('/settimana', { '/api/plan': PASTA_ON_MONDAY, '/api/shopping': { items: [] } });
const openMeal = (): Promise<OpenPage> =>
  open(`/settimana/${MONDAY}/pranzo`, { '/api/plan': PASTA_ON_MONDAY, '/api/recipes': PASTA_ALONE });

/**
 * Writes in a field, in place of what was there.
 *
 * @param page - the page.
 * @param selector - the field's selector.
 * @param text - what to write.
 * @param event - what the field tells the page.
 */
async function write(page: OpenPage, selector: string, text: string, event = 'input'): Promise<void> {
  const field = find(page.element(), selector) as HTMLInputElement;
  field.value = text;
  field.dispatchEvent(new Event(event));
  await page.settle();
}

// What a page holds in memory alone goes away when the app starts again by itself (ADR 0023): the app waits for it. What
// is in the browser, or in the address, does not count. A page that begins to hold something has its case here.
describe('Given an app that can start again by itself', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(window, 'scrollTo').mockReturnValue();
  });

  it.each([
    ['Spesa', (): Promise<OpenPage> => open('/spesa', { '/api/shopping': { items: [] } })],
    ['Settimana', openWeek],
    ['a meal', openMeal],
    ['a recipe', openRecipe],
  ])('Then on %s, just opened, nothing would be lost', async (_page, openIt) => {
    expect.assertions(1);

    await openIt();

    expect(isAppHeld()).toBe(false);
  });

  it('Then neither would it be before the page is drawn', async () => {
    expect.assertions(1);
    await open('/spesa', { '/api/shopping': { items: [] } });

    TestBed.createComponent(ShoppingAddComponent);

    expect(isAppHeld()).toBe(false);
  });

  it('Then something to buy is safe once it is in the list', async () => {
    expect.assertions(4);
    const page = await open('/spesa', { '/api/shopping': { items: [] } });

    await write(page, '#shopping-add', 'Pane');

    expect(isAppHeld(), 'written, and not sent').toBe(true);

    await press(page, '[data-automation=add]');

    expect(isAppHeld(), 'on its way').toBe(true);

    await lose(page, '/api/shopping/items');

    expect(isAppHeld(), 'to try again').toBe(true);

    await press(page, '[data-automation=retry]');
    await answer(page, '/api/shopping/items', { items: [] });

    expect(isAppHeld()).toBe(false);
  });

  it('Then a meal looking for its place waits for it, and then for whoever changes their mind', async () => {
    expect.assertions(4);
    const page = await openWeek();

    await press(page, '[data-automation=move]');

    expect(isAppHeld(), 'picked').toBe(true);

    await press(page, '[data-automation=target]');
    await lose(page, MEALS_URL);

    expect(isAppHeld(), 'to try again').toBe(true);

    await press(page, '[data-automation=retry]');
    await answer(page, MEALS_URL, PASTA_ON_MONDAY);

    expect(isAppHeld(), 'it can be taken back').toBe(true);

    await press(page, '[data-automation=undo]');
    await answer(page, MEALS_URL, PASTA_ON_MONDAY);

    expect(isAppHeld()).toBe(false);
  });

  it('Then what was said of a recipe to buy for holds until it is in the list', async () => {
    expect.assertions(4);
    const page = await openWeek();

    await press(page, 'menu-week-shopping [data-automation=recipe]');

    expect(isAppHeld(), 'left out').toBe(true);

    await press(page, 'menu-week-shopping [data-automation=recipe]');
    await press(page, 'menu-week-shopping [data-automation=shop]');
    await lose(page, '/api/shopping/recipes');

    expect(isAppHeld(), 'to try again').toBe(true);

    await press(page, 'menu-week-shopping [data-automation=retry]');

    expect(isAppHeld(), 'on its way').toBe(true);

    await answer(page, '/api/shopping/recipes', { items: [] });

    expect(isAppHeld()).toBe(false);
  });

  it('Then a meal as the person left it holds until the plan has it', async () => {
    expect.assertions(3);
    const page = await openMeal();

    await press(page, '[data-automation=choice]');
    await lose(page, MEALS_URL);

    expect(isAppHeld(), 'to try again').toBe(true);

    await press(page, '[data-automation=retry]');

    expect(isAppHeld(), 'on its way').toBe(true);

    await answer(page, MEALS_URL, PASTA_ON_MONDAY);

    expect(isAppHeld()).toBe(false);
  });

  it('Then so does a search among the recipes for a meal, which no address has', async () => {
    expect.assertions(2);
    const page = await openMeal();

    await write(page, 'menu-recipe-choices input', 'pasta');

    expect(isAppHeld()).toBe(true);

    await write(page, 'menu-recipe-choices input', '');

    expect(isAppHeld()).toBe(false);
  });

  it('Then the half of a recipe a phone does not open on by itself holds while it is there', async () => {
    expect.assertions(3);
    const page = await openRecipe();

    await press(page, '[data-automation=show-steps]');

    expect(isAppHeld(), 'reading the steps').toBe(true);

    await press(page, '[aria-label="Passo 1 fatto"]');

    expect(isAppHeld(), 'with a step done, it opens on them').toBe(false);

    await press(page, '[data-automation=show-ingredients]');

    expect(isAppHeld(), 'checking an ingredient').toBe(true);
  });

  it('Then a recipe on its way to the list, or stopped, holds until it is there', async () => {
    expect.assertions(2);
    const page = await openRecipe();

    await press(page, '[data-automation=shop]');
    await lose(page, '/api/shopping/recipes/lemon-pasta');

    expect(isAppHeld()).toBe(true);

    await press(page, 'menu-recipe-shopping [data-automation=retry]');
    await answer(page, '/api/shopping/recipes/lemon-pasta', { items: [] });

    expect(isAppHeld()).toBe(false);
  });

  it('Then how it turned out holds from the first word until it is saved', async () => {
    expect.assertions(3);
    const page = await openRecipe();

    await write(page, 'textarea', 'Less salt');

    expect(isAppHeld(), 'written, and not sent').toBe(true);

    await press(page, 'button[data-rating=good]');
    await lose(page, `${RECIPE_URL}/outcomes/${MONDAY}`);

    expect(isAppHeld(), 'to try again').toBe(true);

    await press(page, 'menu-outcome-form [data-automation=retry]');
    await answer(
      page,
      `${RECIPE_URL}/outcomes/${MONDAY}`,
      ratedRecipe({ day: MONDAY, rating: 'good', note: 'Less salt' }),
    );

    expect(isAppHeld()).toBe(false);
  });

  it('Then the address of Home Assistant holds until it is connected', async () => {
    expect.assertions(3);
    const page = await openPage('/impostazioni', MORNING, [provideServiceWorker('sw.js', { enabled: false })]);
    await answer(page, '/api/home', { connected: false });

    expect(isAppHeld(), 'just opened').toBe(false);

    await write(page, '#home-webhook', 'http://home.test/api/webhook/a-secret-name');

    expect(isAppHeld(), 'written, and not sent').toBe(true);

    await press(page, '[data-automation=connect]');
    await answer(page, '/api/home', {});

    expect(isAppHeld()).toBe(false);
  });

  it('Then so does the day it was made, once the person has chosen it', async () => {
    expect.assertions(1);
    const page = await openRecipe();

    await write(page, '[data-automation=day]', '2026-12-20', 'change');

    expect(isAppHeld()).toBe(true);
  });
});
