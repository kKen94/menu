import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import type { Plan, RecipeSummary } from '@models';
import { type OpenPage, openPage } from '../support/open-page';
import { answer, countAsked, leaveBy, lose, press, textsOf } from '../support/page-actions';
import { MONDAY, dish, planned, samplePlan } from '../support/sample-plan';

const PASTA = dish('lemon-pasta');
const SOUP = dish('leek-soup', { servings: 4 });
const SALAD = dish('green-salad', { servings: 6 });
const PATH = `/settimana/${MONDAY}/pranzo`;

/**
 * The week with something for Monday's lunch.
 *
 * @param servings - for how many people.
 * @param dishes - its dishes.
 * @returns the plan.
 */
const lunchOf = (servings: number, ...dishes: RecipeSummary[]): Plan =>
  samplePlan({ [MONDAY]: { lunch: planned(servings, ...dishes) } });

/**
 * Opens the page of Monday's lunch, and answers for the api.
 *
 * @param plan - its week.
 * @returns the page, with the three recipes to choose from.
 */
async function openMeal(plan = samplePlan()): Promise<OpenPage> {
  const page = await openPage(PATH, () => new Date('2026-12-28T08:00:00Z'));
  await answer(page, '/api/plan', plan);
  await answer(page, '/api/recipes', { recipes: [PASTA, SOUP, SALAD], cuisines: [], tags: [] });
  return page;
}

const pick = (page: OpenPage, index: number): Promise<void> => press(page, '[data-automation=choice]', index);
const saved = (page: OpenPage, plan: Plan): Promise<unknown[]> => answer(page, '/api/plan/meals', plan);
const dishes = (page: OpenPage): string[] => textsOf(page, '[data-automation=dishes]');
const barOf = (page: OpenPage): string[] => textsOf(page, '[data-automation=bar]');

describe('Given the page of a meal', () => {
  it('Then it says which one it is and that it is loading, and then what it has', async () => {
    expect.assertions(6);
    const page = await openPage(PATH);

    expect(textsOf(page, 'h1, [data-automation=day]')).toEqual(['Pranzo', 'lunedì 28 dicembre']);
    expect(document.title).toBe('Pranzo di lunedì 28 dicembre · Menu');
    expect(textsOf(page, '[data-automation=loading]')).toEqual(['Carico il pasto']);

    await expect(answer(page, '/api/plan', lunchOf(2, PASTA, SALAD))).resolves.toContain('/api/plan?from=2026-12-28');
    expect(dishes(page)).toEqual(['Lemon pasta Green salad 2 porzioni']);
    expect(
      [...page.element().querySelectorAll('[data-automation=dishes] a')].map(link => link.getAttribute('href')),
    ).toEqual(['/ricette/lemon-pasta?porzioni=2', '/ricette/green-salad?porzioni=2']);
  });

  it('Then the first recipe chosen says for how many people it is, and shows before it is saved', async () => {
    expect.assertions(6);
    const page = await openMeal();

    expect(textsOf(page, '[data-automation=nothing]')).toEqual(['Niente in programma: scegli una ricetta qui sotto.']);
    expect(barOf(page)).toEqual(['']);

    await pick(page, 1);

    expect(dishes(page)).toEqual(['Leek soup 4 porzioni']);
    expect(barOf(page)).toEqual(['Salvo… Fatto']);
    await expect(saved(page, lunchOf(4, SOUP))).resolves.toEqual([
      'PATCH',
      '/api/plan/meals?from=2026-12-28',
      { meals: [{ day: MONDAY, meal: 'lunch', servings: 4, recipes: ['leek-soup'] }] },
    ]);
    expect(barOf(page)).toEqual(['Salvato Fatto']);
  });

  it('Then the next ones follow its servings, and a second press takes one out', async () => {
    expect.assertions(3);
    const page = await openMeal(lunchOf(2, PASTA));

    await pick(page, 2);
    await expect(saved(page, lunchOf(2, PASTA, SALAD))).resolves.toContainEqual({
      meals: [{ day: MONDAY, meal: 'lunch', servings: 2, recipes: ['lemon-pasta', 'green-salad'] }],
    });

    await pick(page, 0);
    await expect(saved(page, lunchOf(2, SALAD))).resolves.toContainEqual({
      meals: [{ day: MONDAY, meal: 'lunch', servings: 2, recipes: ['green-salad'] }],
    });
    expect(dishes(page)).toEqual(['Green salad 2 porzioni']);
  });

  it('Then the last dish taken out empties the meal, and the keyboard stays there', async () => {
    expect.assertions(3);
    const page = await openMeal(lunchOf(2, PASTA));

    await press(page, '[data-automation=remove]');

    await expect(saved(page, samplePlan())).resolves.toContainEqual({
      meals: [{ day: MONDAY, meal: 'lunch', recipes: [] }],
    });
    expect(textsOf(page, '[data-automation=nothing]')).toHaveLength(1);
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Cosa c’è in questo pasto');
  });

  it('Then what changes while a change is on its way waits, and only the last of it leaves', async () => {
    expect.assertions(4);
    const page = await openMeal(lunchOf(2, PASTA));

    await press(page, '[data-automation=more]');
    await press(page, '[data-automation=more]');
    await press(page, '[data-automation=more]');

    expect(dishes(page)).toEqual(['Lemon pasta 5 porzioni']);
    await expect(saved(page, lunchOf(3, PASTA))).resolves.toMatchObject([
      'PATCH',
      expect.any(String),
      { meals: [{ servings: 3 }] },
    ]);
    await expect(saved(page, lunchOf(5, PASTA))).resolves.toMatchObject([
      'PATCH',
      expect.any(String),
      { meals: [{ servings: 5 }] },
    ]);
    await expect(countAsked(page, '/api/plan/meals')).resolves.toBe(0);
  });

  it('Then what does not get through stays as the person left it, and is tried again', async () => {
    expect.assertions(4);
    const page = await openMeal();
    await pick(page, 0);
    await lose(page, '/api/plan/meals');

    expect(barOf(page)).toEqual(['Non arrivo al server: il pasto non è ancora salvato. Riprova']);
    expect(dishes(page)).toEqual(['Lemon pasta 2 porzioni']);

    await press(page, '[data-automation=bar] [data-automation=retry]');

    await expect(saved(page, lunchOf(2, PASTA))).resolves.toContainEqual({
      meals: [{ day: MONDAY, meal: 'lunch', servings: 2, recipes: ['lemon-pasta'] }],
    });
    expect(barOf(page)).toEqual(['Salvato Fatto']);
  });

  it('Then «Fatto» leads to the week when the page was opened by its address', async () => {
    expect.assertions(1);
    const page = await openMeal();
    await pick(page, 0);
    await saved(page, lunchOf(2, PASTA));

    await leaveBy(page, '[data-automation=done]');

    expect(TestBed.inject(Router).url).toBe('/settimana?dal=2026-12-28');
  });

  it('Then «Indietro» goes back to the page it was opened from', async () => {
    expect.assertions(1);
    const page = await openPage('/settimana', () => new Date('2026-12-28T08:00:00Z'));
    await answer(page, '/api/plan', samplePlan());
    await leaveBy(page, '[data-automation=fill]');
    const back = vi.spyOn(TestBed.inject(Location), 'back');

    await press(page, '[data-automation=back]');

    expect(back).toHaveBeenCalledOnce();
  });

  it.each([
    ['another day', '/settimana/2026-12-29/pranzo', 'martedì 29 dicembre', 1],
    ['a day of another week, still on its way', '/settimana/2027-01-04/pranzo', 'lunedì 4 gennaio', 0],
  ])('Then %s has its own meal, and the change just made goes on', async (_case, url, day, empty) => {
    expect.assertions(4);
    const page = await openMeal();
    await pick(page, 0);

    await page.goTo(url);
    await page.settle();

    expect(textsOf(page, '[data-automation=day]')).toEqual([day]);
    expect(dishes(page)).toEqual([]);
    expect(textsOf(page, '[data-automation=nothing]')).toHaveLength(empty);
    await expect(saved(page, lunchOf(2, PASTA))).resolves.toContainEqual({
      meals: [{ day: MONDAY, meal: 'lunch', servings: 2, recipes: ['lemon-pasta'] }],
    });
  });

  describe('When the page, the window or the network comes back', () => {
    it.each([
      ['page', document, 'visibilitychange'],
      ['window', window, 'focus'],
      ['network', window, 'online'],
    ])('Then the meal is brought up to date (%s)', async (_case, target, name) => {
      expect.assertions(1);
      const page = await openMeal();

      target.dispatchEvent(new Event(name));
      await answer(page, '/api/plan', lunchOf(1, SOUP));

      expect(dishes(page)).toEqual(['Leek soup 1 porzione']);
    });

    it('Then a page out of view asks nothing, and neither does one that is saving', async () => {
      expect.assertions(2);
      const page = await openMeal();
      const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');

      document.dispatchEvent(new Event('visibilitychange'));

      await expect(countAsked(page, '/api/plan')).resolves.toBe(0);

      visibility.mockReturnValue('visible');
      await pick(page, 0);
      window.dispatchEvent(new Event('focus'));

      await expect(countAsked(page, '/api/plan')).resolves.toBe(0);
    });
  });

  describe('When the plan does not load', () => {
    it('Then it says why, and tries again', async () => {
      expect.assertions(2);
      const page = await openPage(PATH);
      await lose(page, '/api/plan');

      expect(textsOf(page, '[role=alert] h2')).toEqual(['Non arrivo al server']);

      await press(page, '[data-automation=retry]');
      await answer(page, '/api/plan', lunchOf(1, SOUP));

      expect(dishes(page)).toEqual(['Leek soup 1 porzione']);
    });

    it('Then the meal already there stays', async () => {
      expect.assertions(2);
      const page = await openMeal(lunchOf(1, SOUP));
      window.dispatchEvent(new Event('online'));
      await lose(page, '/api/plan');

      expect(textsOf(page, 'menu-load-problem')).toEqual([
        'Non arrivo al server: vedi l’ultima versione caricata. Riprova',
      ]);
      expect(dishes(page)).toEqual(['Leek soup 1 porzione']);
    });
  });
});
