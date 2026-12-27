import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Outcome } from '@models';
import { type OpenPage, openPage } from '../support/open-page';
import { answer, press, textsOf } from '../support/page-actions';
import { find } from '../support/render';
import { ratedRecipe } from '../support/sample-recipe';

const HISTORY: Outcome[] = [
  { day: '2026-12-26', rating: 'ok', note: 'Less salt' },
  { day: '2026-11-08', rating: 'redo' },
];
const EVENING = new Date('2026-12-27T19:00:00Z');

/**
 * Opens a recipe, and answers for the api.
 *
 * @param more - what its address says after the recipe.
 * @param outcomes - how it turned out until now, the last day first.
 * @param now - reads the clock.
 * @returns the page.
 */
async function openRecipe(more = '', outcomes = HISTORY, now = (): Date => EVENING): Promise<OpenPage> {
  const page = await openPage(`/ricette/lemon-pasta${more}`, now);
  await answer(page, '/api/recipes/lemon-pasta', ratedRecipe(...outcomes));
  return page;
}

const fieldOf = (page: OpenPage): HTMLInputElement => find(page.element(), '[data-automation=day]') as HTMLInputElement;
const history = (page: OpenPage): string[] => textsOf(page, '[data-automation=history] li');

describe('Given every time a recipe was made', () => {
  const scrollIntoView = vi.fn<Element['scrollIntoView']>();

  beforeEach(() => {
    localStorage.clear();
    // The simulated browser lays nothing out, so it does not know how to scroll.
    Element.prototype.scrollIntoView = scrollIntoView;
  });

  it('Then its page says how it turned out, the last day first', async () => {
    expect.assertions(2);

    const page = await openRecipe();

    expect(history(page)).toEqual(['Ok ieri Less salt Modifica', 'Da rifare domenica 8 novembre Modifica']);
    expect(find(page.element(), '[data-automation=edit-outcome]').getAttribute('aria-label')).toBe(
      'Modifica com’è venuta: ieri',
    );
  });

  it('Then before the first one it says what they are for', async () => {
    expect.assertions(1);

    const page = await openRecipe('', []);

    expect(textsOf(page, '[data-automation=no-outcomes]')).toEqual([
      'Non l’hai ancora segnata. Claude legge queste note prima di proporti il piatto dopo.',
    ]);
  });

  it.each([
    ['today', '', '2026-12-27'],
    ['the day of the meal it was opened from', '?porzioni=2&giorno=2026-12-26', '2026-12-26'],
    ['today, when the address has a day that cannot be', '?giorno=2027-01-01', '2026-12-27'],
  ])('Then it begins with %s', async (_case, more, day) => {
    expect.assertions(1);

    const page = await openRecipe(more);

    expect(fieldOf(page).value).toBe(day);
  });

  it('Then an address that asks for them opens the page there', async () => {
    expect.assertions(2);

    await openRecipe('?giorno=2026-12-26#esito');

    expect(scrollIntoView.mock.contexts.map(element => (element as Element).localName)).toEqual([
      'menu-recipe-outcomes',
    ]);
    expect(document.activeElement?.localName).toBe('menu-recipe-outcomes');
  });

  it('Then «Modifica» goes back to that day, where it can be corrected', async () => {
    expect.assertions(4);
    const page = await openRecipe();

    await press(page, '[data-automation=edit-outcome]', 1);

    expect(fieldOf(page).value).toBe('2026-11-08');
    expect(textsOf(page, '[data-automation=ratings] [aria-pressed=true]')).toEqual(['Da rifare']);
    expect(scrollIntoView).toHaveBeenCalledExactlyOnceWith({ block: 'nearest' });
    // The button has gone, and the keyboard is where the day is corrected.
    expect(document.activeElement).toBe(find(page.element(), '[data-automation=outcome]'));
  });

  it.each([
    ['one that is empty', ''],
    ['one still to come', '2026-12-28'],
    ['a year still being typed', '0002-12-20'],
  ])(
    'Then a day in the field that cannot be (%s) is not taken, and goes once the field is left',
    async (_case, day) => {
      expect.assertions(2);
      const page = await openRecipe('?giorno=2026-12-26');
      const field = fieldOf(page);

      field.value = day;
      field.dispatchEvent(new Event('change'));
      await page.settle();

      expect(textsOf(page, '[data-automation=ratings] [aria-pressed=true]')).toEqual(['Ok']);

      field.dispatchEvent(new Event('blur'));

      expect(field.value).toBe('2026-12-26');
    },
  );

  it('Then a page left open overnight moves on once it is back in view', async () => {
    expect.assertions(3);
    let now = EVENING;
    const page = await openRecipe('', HISTORY, () => now);
    now = new Date('2026-12-28T07:00:00Z');
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');

    document.dispatchEvent(new Event('visibilitychange'));
    await page.settle();

    expect(fieldOf(page).value).toBe('2026-12-27');

    visibility.mockReturnValue('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    await page.settle();

    expect([fieldOf(page).value, fieldOf(page).max]).toEqual(['2026-12-28', '2026-12-28']);
    expect(history(page)[0]).toBe('Ok sabato 26 dicembre Less salt Modifica');
  });
});
