import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { type OpenPage, openPage } from '../support/open-page';
import { answer, countAsked, leaveBy, lose, press, textsOf } from '../support/page-actions';
import { find, textOf } from '../support/render';
import { dish, planned, samplePlan } from '../support/sample-plan';
import { SAMPLE_RECIPE } from '../support/sample-recipe';

const PASTA = dish('lemon-pasta');
const SOUP = dish('leek-soup', { cuisine: 'France' });
/** Monday lunch and Wednesday dinner of the week of 28 December. */
const PLAN = samplePlan({
  '2026-12-28': { lunch: planned(1, PASTA) },
  '2026-12-30': { dinner: planned(2, SOUP) },
});
const CHANGED = samplePlan({
  '2026-12-28': { lunch: planned(2, SOUP) },
  '2026-12-30': { dinner: planned(1, PASTA) },
});
const LUNCH = { day: '2026-12-28', meal: 'lunch' };
const DINNER = { day: '2026-12-30', meal: 'dinner' };
/** The places of the week, in the order of the page: lunch and dinner of each day, but the one being moved. */
const WEDNESDAY_DINNER = 4;

/**
 * Opens Settimana, and answers for the api.
 *
 * @param url - the page's address.
 * @param plan - the week.
 * @param now - what the clock says: Tuesday 29 December, in the morning.
 * @returns the page, with its week.
 */
async function openWeek(
  url = '/settimana',
  plan = PLAN,
  now = (): Date => new Date('2026-12-29T08:00:00Z'),
): Promise<OpenPage> {
  const page = await openPage(url, now);
  await answer(page, '/api/plan', plan);
  return page;
}

const barOf = (page: OpenPage): string => textOf(find(page.element(), '[data-automation=bar]'));
const mealsOf = (page: OpenPage): string[] => textsOf(page, '[data-automation=meal] a[href^="/ricette"]');
const urlOf = (): string => TestBed.inject(Router).url;

describe('Given the page Settimana', () => {
  describe('When it opens', () => {
    it('Then its days are there at once, and their meals when they arrive', async () => {
      expect.assertions(6);
      const page = await openPage('/settimana', () => new Date('2026-12-29T08:00:00Z'));

      expect(textsOf(page, '[data-automation=week]')).toEqual(['28 dicembre – 3 gennaio']);
      expect(textsOf(page, '[data-automation=day] h2')).toEqual([
        'Lun 28',
        'Mar 29 oggi',
        'Mer 30',
        'Gio 31',
        'Ven 1',
        'Sab 2',
        'Dom 3',
      ]);
      expect(page.element().querySelectorAll('[data-automation=loading]')).toHaveLength(7);

      await expect(answer(page, '/api/plan', PLAN)).resolves.toEqual(['GET', '/api/plan?from=2026-12-28', null]);
      expect(mealsOf(page)).toEqual(['Lemon pasta', 'Leek soup France · 25 min · per 2']);
      expect(page.element().querySelector('[data-automation=loading]')).toBeNull();
    });

    it('Then a day that is over shows only what it had, and comes after the others on a phone', async () => {
      expect.assertions(2);

      const page = await openWeek('/settimana', PLAN, () => new Date('2026-12-30T08:00:00Z'));
      const days = [...page.element().querySelectorAll('[data-automation=day]')];

      expect(days.map(day => day.querySelectorAll('menu-week-meal').length)).toEqual([1, 0, 2, 2, 2, 2, 2]);
      expect(days.map(day => day.className)).toEqual(['max-wide:order-1', 'max-wide:hidden', '', '', '', '', '']);
    });

    it('Then the shopping, the proteins and the cuisines of the week follow', async () => {
      expect.assertions(4);

      const page = await openWeek();

      expect(textsOf(page, 'menu-week-shopping [data-automation=recipe]')).toEqual(['Leek soup Mer 30 a cena · per 2']);
      expect(textsOf(page, '[data-automation=proteins] li')).toEqual([
        'Legumi 1½ su 3',
        'Pesce 0 su 2',
        'Carne rossa 2 su 1',
      ]);
      expect(
        [...page.element().querySelectorAll<HTMLElement>('[data-automation=proteins] .bg-accent')].map(
          ({ style }) => style.width,
        ),
      ).toEqual(['50%', '0%', '100%']);
      expect(textsOf(page, '[data-automation=cuisines] li')).toEqual(['Italy 1', 'France 1']);
    });

    it('Then a week with nothing planned has no cuisines', async () => {
      expect.assertions(1);

      const page = await openWeek('/settimana', samplePlan());

      expect(page.element().querySelector('[data-automation=cuisines]')).toBeNull();
    });
  });

  describe('When the address says which week it is', () => {
    it.each([
      ['any day of it', '/settimana?dal=2027-01-07', '4–10 gennaio', '2027-01-04'],
      ['a day that does not exist', '/settimana?dal=2026-02-30', '28 dicembre – 3 gennaio', '2026-12-28'],
      ['two of them', '/settimana?dal=2027-01-07&dal=2027-01-08', '28 dicembre – 3 gennaio', '2026-12-28'],
    ])('Then %s opens the week it is in, or this one', async (_case, url, label, monday) => {
      expect.assertions(2);

      const page = await openPage(url, () => new Date('2026-12-29T08:00:00Z'));

      expect(textsOf(page, '[data-automation=week]')).toEqual([label]);
      await expect(answer(page, '/api/plan', samplePlan({}, monday))).resolves.toContain(`/api/plan?from=${monday}`);
    });

    it('Then the weeks around it are a press away, and this one is from any other', async () => {
      expect.assertions(4);
      const page = await openWeek();

      expect(page.element().querySelector('[data-automation=this-week]')).toBeNull();

      await press(page, '[data-automation=after]');

      expect(urlOf()).toBe('/settimana?dal=2027-01-04');
      await expect(answer(page, '/api/plan', samplePlan({}, '2027-01-04'))).resolves.toContain(
        '/api/plan?from=2027-01-04',
      );

      await press(page, '[data-automation=before]');
      await press(page, '[data-automation=before]');
      await press(page, '[data-automation=this-week]');

      expect(urlOf()).toBe('/settimana');
    });

    it('Then the week of before does not stay in the days of the one that is loading', async () => {
      expect.assertions(1);
      const page = await openWeek();

      await press(page, '[data-automation=after]');

      expect(mealsOf(page)).toEqual([]);
    });
  });

  describe('When a meal moves', () => {
    it('Then it leaves its own place to what was there, and it can be taken back', async () => {
      expect.assertions(8);
      const page = await openWeek('/settimana', PLAN, () => new Date('2026-12-28T08:00:00Z'));

      await press(page, '[data-automation=move]');

      expect(barOf(page)).toBe('Scegli il posto per Lemon pasta Lascia stare');
      expect(page.element().querySelectorAll('[data-automation=target]')).toHaveLength(13);

      await press(page, '[data-automation=target]', WEDNESDAY_DINNER);

      expect(barOf(page)).toContain('Cambio il menu…');
      await expect(answer(page, '/api/plan/meals', CHANGED)).resolves.toEqual([
        'PATCH',
        '/api/plan/meals?from=2026-12-28',
        {
          meals: [
            { ...DINNER, servings: 1, recipes: ['lemon-pasta'] },
            { ...LUNCH, servings: 2, recipes: ['leek-soup'] },
          ],
        },
      ]);
      expect(barOf(page)).toBe('Scambiati: Lemon pasta e Leek soup Annulla');
      expect(mealsOf(page)).toEqual(['Leek soup France · 25 min · per 2', 'Lemon pasta Italy · 25 min · per 1']);

      await press(page, '[data-automation=undo]');

      await expect(answer(page, '/api/plan/meals', PLAN)).resolves.toContainEqual({
        meals: [
          { ...DINNER, servings: 2, recipes: ['leek-soup'] },
          { ...LUNCH, servings: 1, recipes: ['lemon-pasta'] },
        ],
      });
      expect(barOf(page)).toBe('Tutto come prima');
    });

    it('Then on a meal with nothing planned it leaves nothing behind', async () => {
      expect.assertions(2);
      const page = await openWeek('/settimana', PLAN, () => new Date('2026-12-28T08:00:00Z'));

      await press(page, '[data-automation=move]');
      await press(page, '[data-automation=target]');

      await expect(answer(page, '/api/plan/meals', PLAN)).resolves.toContainEqual({
        meals: [
          { day: '2026-12-28', meal: 'dinner', servings: 1, recipes: ['lemon-pasta'] },
          { ...LUNCH, recipes: [] },
        ],
      });
      expect(barOf(page)).toBe('Lemon pasta: ora è Lun 28 a cena Annulla');
    });

    it('Then it can go to another week', async () => {
      expect.assertions(3);
      const page = await openWeek('/settimana', PLAN, () => new Date('2026-12-28T08:00:00Z'));
      await press(page, '[data-automation=move]');

      await press(page, '[data-automation=after]');
      await answer(page, '/api/plan', samplePlan({}, '2027-01-04'));

      expect(barOf(page)).toBe('Scegli il posto per Lemon pasta Lascia stare');
      expect(page.element().querySelectorAll('[data-automation=target]')).toHaveLength(14);

      await press(page, '[data-automation=target]');

      await expect(answer(page, '/api/plan/meals', samplePlan({}, '2027-01-04'))).resolves.toEqual([
        'PATCH',
        '/api/plan/meals?from=2027-01-04',
        {
          meals: [
            { day: '2027-01-04', meal: 'lunch', servings: 1, recipes: ['lemon-pasta'] },
            { ...LUNCH, recipes: [] },
          ],
        },
      ]);
    });

    it.each<[string, (page: OpenPage) => Promise<void>]>([
      ['«Lascia stare»', (page): Promise<void> => press(page, '[data-automation=cancel]')],
      ['its own button again', (page): Promise<void> => press(page, '[data-automation=move]')],
      [
        'Esc',
        async (page): Promise<void> => {
          document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
          await page.settle();
        },
      ],
    ])('Then %s leaves it where it is', async (_case, leave) => {
      expect.assertions(3);
      const page = await openWeek('/settimana', PLAN, () => new Date('2026-12-28T08:00:00Z'));
      await press(page, '[data-automation=move]');

      await leave(page);

      expect(barOf(page)).toBe('');
      expect(page.element().querySelector('[data-automation=target]')).toBeNull();
      await expect(countAsked(page, '/api/plan/meals')).resolves.toBe(0);
    });

    it('Then Esc when nothing moves leaves what the last change did, with the way to take it back', async () => {
      expect.assertions(1);
      const page = await openWeek();
      await press(page, '[data-automation=move]');
      await press(page, '[data-automation=target]');
      await answer(page, '/api/plan/meals', PLAN);

      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      await page.settle();

      expect(barOf(page)).toBe('Leek soup: ora è Mar 29 a pranzo Annulla');
    });

    it('Then one that is emptied meanwhile is no longer looking for a place', async () => {
      expect.assertions(1);
      const page = await openWeek();
      await press(page, '[data-automation=move]');

      window.dispatchEvent(new Event('focus'));
      await answer(page, '/api/plan', samplePlan());

      expect(barOf(page)).toBe('');
    });

    it('Then a press that comes when there is nothing left to move does nothing', async () => {
      expect.assertions(1);
      const page = await openWeek();
      await press(page, '[data-automation=move]');
      window.dispatchEvent(new Event('focus'));
      await page.settle();

      // The answer goes through a few promises, one after the other; the page is drawn again only later, in its own task.
      page.http.expectOne(({ url }) => url === '/api/plan').flush(samplePlan());
      for (let turn = 0; turn < 10; turn += 1) await Promise.resolve();
      find(page.element(), '[data-automation=target]').click();

      await expect(countAsked(page, '/api/plan/meals')).resolves.toBe(0);
    });

    it('Then a second press does nothing while the first is on its way', async () => {
      expect.assertions(1);
      const page = await openWeek();
      await press(page, '[data-automation=move]');

      await press(page, '[data-automation=target]');
      await press(page, '[data-automation=target]');

      await expect(countAsked(page, '/api/plan/meals')).resolves.toBe(1);
    });

    it('Then a change that does not get through says so, and is tried again as it was', async () => {
      expect.assertions(4);
      const page = await openWeek();
      await press(page, '[data-automation=move]');
      await press(page, '[data-automation=target]');
      await lose(page, '/api/plan/meals');

      expect(barOf(page)).toBe(
        'Scegli il posto per Leek soup Lascia stare Non arrivo al server: il menu è rimasto com’era. Riprova',
      );

      await press(page, '[data-automation=retry]');

      await expect(answer(page, '/api/plan/meals', PLAN)).resolves.toContainEqual({
        meals: [
          { day: '2026-12-29', meal: 'lunch', servings: 2, recipes: ['leek-soup'] },
          { ...DINNER, recipes: [] },
        ],
      });
      expect(barOf(page)).toBe('Leek soup: ora è Mar 29 a pranzo Annulla');
      // The button that was pressed is gone: the meals take the keyboard's place.
      expect(document.activeElement?.getAttribute('aria-label')).toBe('I pasti della settimana');
    });
  });

  describe('When it is opened from a recipe, which looks for its place', () => {
    it('Then the recipe goes where the person says, and the address forgets it', async () => {
      expect.assertions(6);
      const page = await openWeek('/settimana?dal=2026-12-28&ricetta=lemon-pasta');

      // Its title is on its way: the places are there already.
      expect(barOf(page)).toBe('Scegli il posto per la ricetta Lascia stare');

      await answer(page, '/api/recipes/lemon-pasta', SAMPLE_RECIPE);

      expect(barOf(page)).toBe('Scegli il posto per Lemon pasta Lascia stare');

      await press(page, '[data-automation=target]', 3);

      await expect(answer(page, '/api/plan/meals', PLAN)).resolves.toContainEqual({
        meals: [{ ...DINNER, recipes: ['lemon-pasta'] }],
      });
      expect(barOf(page)).toBe('Lemon pasta: ora è Mer 30 a cena, al posto di Leek soup Annulla');
      expect(urlOf()).toBe('/settimana?dal=2026-12-28');

      await press(page, '[data-automation=undo]');

      await expect(answer(page, '/api/plan/meals', PLAN)).resolves.toContainEqual({
        meals: [{ ...DINNER, servings: 2, recipes: ['leek-soup'] }],
      });
    });

    it('Then whoever has gone to another page before the answer stays there', async () => {
      expect.assertions(1);
      const page = await openWeek('/settimana?ricetta=lemon-pasta');
      await answer(page, '/api/recipes/lemon-pasta', SAMPLE_RECIPE);
      await press(page, '[data-automation=target]');

      await page.goTo('/spesa');
      await answer(page, '/api/plan/meals', PLAN);

      expect(urlOf()).toBe('/spesa');
    });

    it('Then the recipe just read is not asked for again, and «Lascia stare» forgets it', async () => {
      expect.assertions(3);
      const page = await openPage('/ricette/lemon-pasta', () => new Date('2026-12-29T08:00:00Z'));
      await answer(page, '/api/recipes/lemon-pasta', SAMPLE_RECIPE);
      await leaveBy(page, '[data-automation=plan]');
      await answer(page, '/api/plan', PLAN);

      expect(barOf(page)).toBe('Scegli il posto per Lemon pasta Lascia stare');
      await expect(countAsked(page, '/api/recipes/lemon-pasta')).resolves.toBe(0);

      await press(page, '[data-automation=cancel]');

      expect(urlOf()).toBe('/settimana');
    });

    it('Then every meal is a place, and none of them moves meanwhile', async () => {
      expect.assertions(2);
      const page = await openWeek('/settimana?ricetta=lemon-pasta', PLAN);
      await answer(page, '/api/recipes/lemon-pasta', SAMPLE_RECIPE);

      expect(page.element().querySelector('[data-automation=move]')).toBeNull();
      expect(page.element().querySelectorAll('[data-automation=target]')).toHaveLength(12);
    });
  });

  describe('When something else changes the plan', () => {
    it.each([
      ['page comes back into view', document, 'visibilitychange'],
      ['window has the keyboard again', window, 'focus'],
      ['network comes back', window, 'online'],
    ])('Then when the %s it is brought up to date', async (_case, target, name) => {
      expect.assertions(1);
      const page = await openWeek('/settimana', samplePlan());

      target.dispatchEvent(new Event(name));
      await answer(page, '/api/plan', PLAN);

      expect(mealsOf(page)).toHaveLength(2);
    });

    it('Then a page that goes out of view asks nothing', async () => {
      expect.assertions(1);
      const page = await openWeek();
      vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');

      document.dispatchEvent(new Event('visibilitychange'));

      await expect(countAsked(page, '/api/plan')).resolves.toBe(0);
    });
  });

  describe('When it does not load', () => {
    it('Then it says why in place of the days, and tries again', async () => {
      expect.assertions(3);
      const page = await openPage('/settimana');
      await lose(page, '/api/plan');

      expect(textsOf(page, '[role=alert] h2')).toEqual(['Non arrivo al server']);
      expect(page.element().querySelector('[data-automation=day]')).toBeNull();

      await press(page, '[data-automation=retry]');
      await answer(page, '/api/plan', PLAN);

      expect(page.element().querySelectorAll('[data-automation=day]')).toHaveLength(7);
    });

    it('Then the days already there stay', async () => {
      expect.assertions(2);
      const page = await openWeek();
      window.dispatchEvent(new Event('online'));
      await lose(page, '/api/plan');

      expect(textsOf(page, 'menu-load-problem')).toEqual([
        'Non arrivo al server: vedi l’ultima versione caricata. Riprova',
      ]);
      expect(mealsOf(page)).toHaveLength(2);
    });
  });
});
