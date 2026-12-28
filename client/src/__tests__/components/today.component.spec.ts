import { describe, expect, it, vi } from 'vitest';
import type { Plan } from '@models';
import { MONDAY_MORNING } from '../mocks/day.mock';
import { TONIGHT_AND_TOMORROW } from '../mocks/plan.mock';
import { type OpenPage, openPage } from '../support/open-page';
import { answer, countAsked, lose, press, textsOf } from '../support/page-actions';
import { find, textOf } from '../support/render';
import { dish, planned, samplePlan } from '../support/sample-plan';
import { ratedRecipe } from '../support/sample-recipe';

/**
 * Opens Oggi, and answers for the api.
 *
 * @param now - reads the clock.
 * @param plan - the seven days from yesterday.
 * @returns the page, with its meals.
 */
async function openToday(now = (): Date => MONDAY_MORNING, plan = TONIGHT_AND_TOMORROW): Promise<OpenPage> {
  const page = await openPage('/oggi', now);
  await answer(page, '/api/plan', plan);
  return page;
}

const titleOf = (page: OpenPage): string => textOf(find(page.element(), 'h1'));

describe('Given the page Oggi', () => {
  it('Then it says that it is loading, and then what to cook next, before anything else', async () => {
    expect.assertions(6);
    const page = await openPage('/oggi', () => MONDAY_MORNING);

    expect(titleOf(page)).toBe('lunedì 28 dicembre');
    expect(textsOf(page, '[data-automation=loading]')).toEqual(['Carico il menu di oggi']);

    await expect(answer(page, '/api/plan', TONIGHT_AND_TOMORROW)).resolves.toEqual([
      'GET',
      '/api/plan?from=2026-12-27',
      null,
    ]);
    expect(textsOf(page, '[data-automation=next] h2')).toEqual(['Lemon pasta']);
    expect(textsOf(page, '[data-automation=after]')).toEqual(['Dopo domani a pranzo Leek soup France · 1 h · per 1']);
    expect(page.element().querySelector('[data-automation=loading]')).toBeNull();
  });

  it('Then a meal of today with nothing planned leads to its page', async () => {
    expect.assertions(2);

    const page = await openToday();

    expect(textsOf(page, '[data-automation=fill]')).toEqual(['oggi a pranzo Niente in programma Scegli']);
    expect(find(page.element(), '[data-automation=fill]').getAttribute('href')).toBe('/settimana/2026-12-28/pranzo');
  });

  it('Then what has been cooked today comes after, to say how it turned out', async () => {
    expect.assertions(2);

    // Half past ten in the evening.
    const page = await openToday(() => new Date('2026-12-28T21:30:00Z'));

    expect(textsOf(page, '[data-automation=next] h2')).toEqual(['Leek soup']);
    expect(textsOf(page, '[data-automation=done] h2')).toEqual(['oggi a cena Lemon pasta']);
  });

  it('Then a meal of yesterday is there too, as long as nobody has said how it turned out', async () => {
    expect.assertions(3);
    const day = '2026-12-27';
    const outcome = { day, rating: 'good' } as const;
    const yesterday = (...given: Parameters<typeof dish>[1][]): Plan =>
      samplePlan({ [day]: { dinner: planned(2, dish('lemon-pasta', ...given)) } }, day);
    const page = await openToday(undefined, yesterday());

    expect(textsOf(page, '[data-automation=done] h2')).toEqual(['ieri a cena Lemon pasta']);

    // Under the finger that has just said so it stays, until the page is opened again.
    await press(page, '[data-automation=ratings] button');
    await answer(page, `/api/recipes/lemon-pasta/outcomes/${day}`, ratedRecipe(outcome));

    expect(textsOf(page, '[data-automation=done] [aria-pressed=true]')).toEqual(['Buona']);

    await page.goTo('/settimana');
    await answer(page, '/api/plan', TONIGHT_AND_TOMORROW);
    await page.goTo('/oggi');
    await answer(page, '/api/plan', yesterday({ outcome, lastOutcome: outcome }));

    expect(textsOf(page, '[data-automation=done], [data-automation=nothing] h2')).toEqual(['Niente in programma']);
  });

  it('Then with nothing planned it leads to the week', async () => {
    expect.assertions(3);

    const page = await openToday(undefined, samplePlan());

    expect(textsOf(page, '[data-automation=nothing] h2')).toEqual(['Niente in programma']);
    expect(find(page.element(), '[data-automation=nothing] a').getAttribute('href')).toBe('/settimana');
    expect(page.element().querySelector('[data-automation=next], [data-automation=after]')).toBeNull();
  });

  it('Then after midnight in Rome it moves on by itself, with what it already knows of the new day', async () => {
    expect.assertions(4);
    // 23:59 in Rome, already the 29th in the zone the tests run in.
    let now = new Date('2026-12-28T22:59:00Z');
    const page = await openToday(() => now);

    expect(titleOf(page)).toBe('lunedì 28 dicembre');

    now = new Date('2026-12-29T07:30:00Z');
    document.dispatchEvent(new Event('visibilitychange'));
    await page.settle();

    expect(titleOf(page)).toBe('martedì 29 dicembre');
    expect(textsOf(page, '[data-automation=next] p').at(0)).toBe('Prossimo pasto · oggi a pranzo');
    await expect(answer(page, '/api/plan', TONIGHT_AND_TOMORROW)).resolves.toContain('/api/plan?from=2026-12-28');
  });

  it.each([
    ['page comes back into view', document, 'visibilitychange'],
    ['window has the keyboard again', window, 'focus'],
    ['network comes back', window, 'online'],
  ])('Then when the %s it is brought up to date', async (_case, target, name) => {
    expect.assertions(2);
    const page = await openToday(undefined, samplePlan());

    target.dispatchEvent(new Event(name));

    await expect(answer(page, '/api/plan', TONIGHT_AND_TOMORROW)).resolves.toContain('/api/plan?from=2026-12-27');
    expect(textsOf(page, '[data-automation=next] h2')).toEqual(['Lemon pasta']);
  });

  it('Then a page that goes out of view asks nothing', async () => {
    expect.assertions(1);
    const page = await openToday();
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');

    document.dispatchEvent(new Event('visibilitychange'));

    await expect(countAsked(page, '/api/plan')).resolves.toBe(0);
  });

  it('Then a failure says why, and tries again', async () => {
    expect.assertions(2);
    const page = await openPage('/oggi', () => MONDAY_MORNING);
    await lose(page, '/api/plan');

    expect(textsOf(page, '[role=alert] h2')).toEqual(['Non arrivo al server']);

    await press(page, '[data-automation=retry]');
    await answer(page, '/api/plan', TONIGHT_AND_TOMORROW);

    expect(textsOf(page, '[data-automation=next] h2')).toEqual(['Lemon pasta']);
  });

  it('Then a failure that comes later leaves what is there', async () => {
    expect.assertions(3);
    const page = await openToday();
    window.dispatchEvent(new Event('online'));
    await lose(page, '/api/plan');

    expect(textsOf(page, 'menu-load-problem')).toEqual([
      'Non arrivo al server: vedi l’ultima versione caricata. Riprova',
    ]);
    expect(textsOf(page, '[data-automation=next] h2')).toEqual(['Lemon pasta']);

    await press(page, '[data-automation=retry]');
    await answer(page, '/api/plan', TONIGHT_AND_TOMORROW);

    expect(page.element().querySelector('menu-load-problem')).toBeNull();
  });
});
