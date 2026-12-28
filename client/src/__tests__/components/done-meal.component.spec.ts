import { describe, expect, it } from 'vitest';
import type { PlannedDish } from '@models';
import { MONDAY } from '../mocks/day.mock';
import { PASTA } from '../mocks/dish.mock';
import { LESS_SALT_ON_MONDAY } from '../mocks/outcome.mock';
import { type OpenPage, openPage } from '../support/open-page';
import { answer, countAsked, press, textsOf } from '../support/page-actions';
import { dish, planned, samplePlan } from '../support/sample-plan';
import { ratedRecipe } from '../support/sample-recipe';

/**
 * Opens Oggi after a dinner.
 *
 * @param dishes - what there was, the main dish first.
 * @returns the page.
 */
async function openAfterDinner(...dishes: PlannedDish[]): Promise<OpenPage> {
  const page = await openPage('/oggi', () => new Date('2026-12-28T21:30:00Z'));
  // The page asks for the days from yesterday.
  await answer(page, '/api/plan', samplePlan({ [MONDAY]: { dinner: planned(2, ...dishes) } }, '2026-12-27'));
  return page;
}

const cards = (page: OpenPage): string[] => textsOf(page, 'menu-done-meal');

describe('Given a meal that is over', () => {
  it('Then it asks how its main dish turned out, and each dish leads to its recipe for that day', async () => {
    expect.assertions(2);

    const page = await openAfterDinner(PASTA, dish('green-salad'));

    expect(cards(page)).toEqual([
      'oggi a cena Lemon pasta Com’è venuta? Buona Ok Da rifare Scrivi due parole + Green salad',
    ]);
    expect([...page.element().querySelectorAll('menu-done-meal a')].map(link => link.getAttribute('href'))).toEqual([
      '/ricette/lemon-pasta?porzioni=2&giorno=2026-12-28',
      '/ricette/lemon-pasta?porzioni=2&giorno=2026-12-28#esito',
      '/ricette/green-salad?porzioni=2&giorno=2026-12-28#esito',
    ]);
  });

  it('Then a press on the answer saves it, and the page has it without asking for the plan again', async () => {
    expect.assertions(3);
    const page = await openAfterDinner(PASTA);

    await press(page, '[data-automation=ratings] button', 1);

    await expect(
      answer(page, `/api/recipes/lemon-pasta/outcomes/${MONDAY}`, ratedRecipe({ day: MONDAY, rating: 'ok' })),
    ).resolves.toEqual(['PUT', `/api/recipes/lemon-pasta/outcomes/${MONDAY}`, { rating: 'ok' }]);
    expect(textsOf(page, 'menu-done-meal [aria-pressed=true]')).toEqual(['Ok']);
    await expect(countAsked(page, '/api/plan')).resolves.toBe(0);
  });

  it('Then its words are there to read, and another answer keeps them', async () => {
    expect.assertions(2);
    const page = await openAfterDinner(
      dish('lemon-pasta', { outcome: LESS_SALT_ON_MONDAY, lastOutcome: LESS_SALT_ON_MONDAY }),
    );

    expect(cards(page)).toEqual([
      'oggi a cena Lemon pasta Com’è venuta? Buona Ok Da rifare Less salt Cambia le parole',
    ]);

    await press(page, '[data-automation=ratings] button');

    await expect(
      answer(
        page,
        `/api/recipes/lemon-pasta/outcomes/${MONDAY}`,
        ratedRecipe({ ...LESS_SALT_ON_MONDAY, rating: 'good' }),
      ),
    ).resolves.toContainEqual({ rating: 'good', note: 'Less salt' });
  });
});
