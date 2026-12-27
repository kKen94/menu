import { beforeEach, describe, expect, it } from 'vitest';
import type { Outcome } from '@models';
import { type OpenPage, openPage } from '../support/open-page';
import { answer, countAsked, lose, press, textsOf } from '../support/page-actions';
import { find } from '../support/render';
import { ratedRecipe } from '../support/sample-recipe';

const TODAY = '2026-12-27';
const PATH = '/ricette/lemon-pasta';
const OUTCOMES = '/api/recipes/lemon-pasta/outcomes';
const GOOD: Outcome = { day: TODAY, rating: 'good' };

/**
 * Opens a recipe on the day it was made, and answers for the api.
 *
 * @param outcomes - how it turned out until now, the last day first.
 * @returns the page.
 */
async function openRecipe(...outcomes: Outcome[]): Promise<OpenPage> {
  const page = await openPage(PATH, () => new Date('2026-12-27T19:00:00Z'));
  await answer(page, '/api/recipes/lemon-pasta', ratedRecipe(...outcomes));
  return page;
}

const rate = (page: OpenPage, rating: Outcome['rating']): Promise<void> => press(page, `button[data-rating=${rating}]`);
const saved = (page: OpenPage, ...outcomes: Outcome[]): Promise<unknown[]> =>
  answer(page, `${OUTCOMES}/${TODAY}`, ratedRecipe(...outcomes));
const pressed = (page: OpenPage): string[] => textsOf(page, '[data-automation=ratings] [aria-pressed=true]');
const statusOf = (page: OpenPage): string[] => textsOf(page, '[data-automation=saved]');
const fieldOf = (page: OpenPage): HTMLTextAreaElement => find(page.element(), 'textarea') as HTMLTextAreaElement;

/**
 * Types some words, in place of what was there.
 *
 * @param page - the page.
 * @param words - the words.
 */
async function type(page: OpenPage, words: string): Promise<void> {
  const field = fieldOf(page);
  field.value = words;
  field.dispatchEvent(new Event('input'));
  await page.settle();
}

/**
 * Chooses the day the recipe was made.
 *
 * @param page - the page.
 * @param day - the day.
 */
async function choose(page: OpenPage, day: string): Promise<void> {
  const field = find(page.element(), '[data-automation=day]') as HTMLInputElement;
  field.value = day;
  field.dispatchEvent(new Event('change'));
  await page.settle();
}

describe('Given how a recipe turned out on a day', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('Then a press on a rating saves it, and it shows before the api has answered', async () => {
    expect.assertions(5);
    const page = await openRecipe();

    expect(pressed(page)).toEqual([]);

    await rate(page, 'good');

    expect([pressed(page), statusOf(page)]).toEqual([['Buona'], ['Salvo…']]);
    await expect(saved(page, GOOD)).resolves.toEqual(['PUT', `${OUTCOMES}/${TODAY}`, { rating: 'good' }]);
    expect([pressed(page), statusOf(page)]).toEqual([['Buona'], ['Salvato']]);
    expect(page.element().querySelector('[data-automation=save-words]')).toBeNull();
  });

  it('Then the words typed before the rating go with it', async () => {
    expect.assertions(3);
    const page = await openRecipe();
    await type(page, ' Less salt ');

    expect(statusOf(page)).toEqual(['Le salvo appena scegli com’è venuta.']);

    await rate(page, 'ok');

    await expect(saved(page, { day: TODAY, rating: 'ok', note: 'Less salt' })).resolves.toContainEqual({
      rating: 'ok',
      note: 'Less salt',
    });
    expect([statusOf(page), fieldOf(page).value]).toEqual([['Salvato'], 'Less salt']);
  });

  it('Then the words typed after it have a button, which goes away once they are saved', async () => {
    expect.assertions(4);
    const page = await openRecipe(GOOD);

    expect(statusOf(page)).toEqual(['']);

    await type(page, 'More lemon');
    await press(page, '[data-automation=save-words]');

    await expect(saved(page, { ...GOOD, note: 'More lemon' })).resolves.toContainEqual({
      rating: 'good',
      note: 'More lemon',
    });
    expect(page.element().querySelector('[data-automation=save-words]')).toBeNull();
    // What held the button takes the keyboard's place.
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Com’è venuta: Lemon pasta');
  });

  it('Then the words typed while the others are on their way are still there to save', async () => {
    expect.assertions(2);
    const page = await openRecipe(GOOD);
    await type(page, 'More lemon');
    await press(page, '[data-automation=save-words]');
    await type(page, 'More lemon, less salt');

    await saved(page, { ...GOOD, note: 'More lemon' });

    expect(fieldOf(page).value).toBe('More lemon, less salt');
    expect(textsOf(page, '[data-automation=save-words]')).toEqual(['Salva']);
  });

  it('Then a press on the rating that is there takes it back, and its words stay in the field', async () => {
    expect.assertions(3);
    const page = await openRecipe({ ...GOOD, note: 'Less salt' });

    await rate(page, 'good');

    expect(pressed(page)).toEqual([]);
    await expect(saved(page)).resolves.toEqual(['DELETE', `${OUTCOMES}/${TODAY}`, null]);
    expect([pressed(page), statusOf(page), fieldOf(page).value]).toEqual([
      [],
      ['Le salvo appena scegli com’è venuta.'],
      'Less salt',
    ]);
  });

  it('Then one thing is saved at a time', async () => {
    expect.assertions(3);
    const page = await openRecipe(GOOD);

    await rate(page, 'redo');
    await rate(page, 'ok');
    await rate(page, 'good');

    expect(find(page.element(), 'button[data-rating=ok]').getAttribute('aria-disabled')).toBe('true');
    await expect(saved(page, { ...GOOD, rating: 'redo' })).resolves.toContainEqual({ rating: 'redo' });
    await expect(countAsked(page, `${OUTCOMES}/${TODAY}`)).resolves.toBe(0);
  });

  it('Then what does not get through says so, and is tried again as it was', async () => {
    expect.assertions(4);
    const page = await openRecipe(GOOD);
    await rate(page, 'redo');
    await lose(page, `${OUTCOMES}/${TODAY}`);

    expect(pressed(page)).toEqual(['Buona']);
    expect(textsOf(page, 'menu-load-problem')).toEqual(['Non arrivo al server: non l’ho segnato. Riprova']);

    await press(page, '[data-automation=retry]');

    await expect(saved(page, { ...GOOD, rating: 'redo' })).resolves.toContainEqual({ rating: 'redo' });
    expect(textsOf(page, 'menu-load-problem')).toEqual([]);
  });

  it('Then it says so even to who has gone to another day, with the name of its own', async () => {
    expect.assertions(4);
    const page = await openRecipe();
    await rate(page, 'good');
    await choose(page, '2026-12-20');

    expect(pressed(page)).toEqual([]);

    await lose(page, `${OUTCOMES}/${TODAY}`);

    expect(textsOf(page, 'menu-load-problem')).toEqual([
      'Non arrivo al server: non ho segnato domenica 27 dicembre. Riprova',
    ]);

    await press(page, '[data-automation=retry]');

    await expect(saved(page, GOOD)).resolves.toContain('PUT');
    // It was for the other day: this one still has nothing.
    expect([pressed(page), statusOf(page)]).toEqual([[], ['']]);
  });

  it('Then the words not saved yet follow to another day, unless that one has something of its own', async () => {
    expect.assertions(2);
    const page = await openRecipe({ day: '2026-12-20', rating: 'redo', note: 'Too thick' });
    await type(page, 'Less salt');

    await choose(page, '2026-12-26');

    expect(fieldOf(page).value).toBe('Less salt');

    await choose(page, '2026-12-20');

    expect([fieldOf(page).value, pressed(page)]).toEqual(['Too thick', ['Da rifare']]);
  });

  it('Then what was just said goes on when the page closes, and is there when it opens again', async () => {
    expect.assertions(1);
    const page = await openRecipe();
    await rate(page, 'good');

    await page.goTo('/oggi');
    await saved(page, GOOD);
    await page.goTo(PATH);
    await page.settle();

    expect(pressed(page)).toEqual(['Buona']);
  });
});
