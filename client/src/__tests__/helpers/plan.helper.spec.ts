import { describe, expect, it } from 'vitest';
import {
  cuisinesOf,
  mealCardOf,
  mealChangeOf,
  placedTextOf,
  proteinRowsOf,
  ratedPlanOf,
  recipesToBuyOf,
  todayMenuOf,
  unratedMealsOf,
  weekDaysOf,
} from '@helpers';
import type { Outcome } from '@models';
import { MONDAY, dish, planned, samplePlan } from '../support/sample-plan';
import { ratedRecipe } from '../support/sample-recipe';

const PASTA = dish('lemon-pasta');
const SOUP = dish('leek-soup', { cuisine: 'France', totalMinutes: 60 });
const SALAD = dish('green-salad', { cuisine: undefined });

/** Monday lunch and dinner, Tuesday dinner with a side dish, and the soup again on Thursday. */
const PLAN = samplePlan({
  '2026-12-28': { lunch: planned(1, PASTA), dinner: planned(2, SOUP) },
  '2026-12-29': { dinner: planned(2, PASTA, SALAD) },
  '2026-12-31': { lunch: planned(3, SOUP) },
});

describe('Given a week of the plan', () => {
  it('Then its days say which is today, which are over, and which have nothing', () => {
    expect.assertions(2);

    const days = weekDaysOf(MONDAY, PLAN, '2026-12-29');

    expect(days.map(({ label, isPast, isToday, isEmpty }) => [label, isPast, isToday, isEmpty])).toEqual([
      ['Lun 28', true, false, false],
      ['Mar 29', false, true, false],
      ['Mer 30', false, false, true],
      ['Gio 31', false, false, false],
      ['Ven 1', false, false, true],
      ['Sab 2', false, false, true],
      ['Dom 3', false, false, true],
    ]);
    expect(days[1]?.meals?.map(({ label, main, sides }) => [label, main?.title, sides.length])).toEqual([
      ['Pranzo', undefined, 0],
      ['Cena', 'Lemon pasta', 1],
    ]);
  });

  it('Then the days are there before the plan is, without their meals', () => {
    expect.assertions(2);

    const days = weekDaysOf(MONDAY, undefined, MONDAY);

    expect(days.map(({ day }) => day)).toEqual(PLAN.days.map(({ day }) => day));
    expect(days.some(({ meals, isEmpty }) => meals !== undefined || isEmpty)).toBe(false);
  });

  it('Then the recipes still to cook are there once, with the servings of every meal', () => {
    expect.assertions(1);

    // 14:59 in Rome: Monday's lunch is not over yet.
    expect(recipesToBuyOf(PLAN, new Date('2026-12-28T13:59:00Z'))).toEqual([
      { id: 'lemon-pasta', title: 'Lemon pasta', servings: 3, when: 'Lun 28 a pranzo, Mar 29 a cena' },
      { id: 'leek-soup', title: 'Leek soup', servings: 5, when: 'Lun 28 a cena, Gio 31 a pranzo' },
      { id: 'green-salad', title: 'Green salad', servings: 2, when: 'Mar 29 a cena' },
    ]);
  });

  it('Then what is over is not to buy for, and nobody buys for more than twenty', () => {
    expect.assertions(1);
    const big = samplePlan({ '2026-12-28': { lunch: planned(9, PASTA), dinner: planned(12, SOUP) } });
    const more = { ...big, days: [...big.days, { day: '2027-01-04', lunch: planned(12, SOUP) }] };

    expect(recipesToBuyOf(more, new Date('2026-12-28T14:00:00Z')).map(({ id, servings }) => [id, servings])).toEqual([
      ['leek-soup', 20],
    ]);
  });

  it('Then its cuisines are counted on the main dishes, the most frequent first', () => {
    expect.assertions(1);
    const plan = samplePlan({
      '2026-12-28': { lunch: planned(1, SALAD), dinner: planned(2, SOUP) },
      '2026-12-29': { lunch: planned(1, PASTA, SOUP), dinner: planned(2, PASTA) },
    });

    expect(cuisinesOf(plan)).toEqual([
      { cuisine: 'Italy', meals: 2 },
      { cuisine: 'France', meals: 1 },
    ]);
  });

  it('Then its proteins read as a number out of another, and a bar is never more than full', () => {
    expect.assertions(1);

    expect(proteinRowsOf(PLAN.proteins)).toEqual([
      { label: 'Legumi', amount: '1½ su 3', percent: 50 },
      { label: 'Pesce', amount: '0 su 2', percent: 0 },
      { label: 'Carne rossa', amount: '2 su 1', percent: 100 },
    ]);
  });
});

describe('Given the seven days from yesterday', () => {
  it.each([
    ['the morning', '2026-12-28T08:00:00Z', 'oggi a pranzo', [], ['oggi a cena', 'domani a cena', 'giovedì a pranzo']],
    [
      'the last minute of lunch',
      '2026-12-28T13:59:00Z',
      'oggi a pranzo',
      [],
      ['oggi a cena', 'domani a cena', 'giovedì a pranzo'],
    ],
    ['the afternoon', '2026-12-28T14:00:00Z', 'oggi a cena', ['oggi a pranzo'], ['domani a cena', 'giovedì a pranzo']],
    [
      'the late evening',
      '2026-12-28T21:00:00Z',
      'domani a cena',
      ['oggi a cena', 'oggi a pranzo'],
      ['giovedì a pranzo'],
    ],
  ])('Then in %s the next meal is the one to cook', (_case, moment, next, done, after) => {
    expect.assertions(1);

    const menu = todayMenuOf(PLAN, new Date(moment), []);

    expect([menu.next?.near, menu.done.map(({ near }) => near), menu.after.map(({ near }) => near)]).toEqual([
      next,
      done,
      after,
    ]);
  });

  it("Then today's meals with nothing planned are there to fill, until their hour is over", () => {
    expect.assertions(2);
    const today = (moment: string): string[] => todayMenuOf(PLAN, new Date(moment), []).empty.map(({ path }) => path);

    expect(today('2026-12-29T08:00:00Z')).toEqual(['/settimana/2026-12-29/pranzo']);
    expect(today('2026-12-29T14:00:00Z')).toEqual([]);
  });

  it('Then with nothing planned there is no next meal', () => {
    expect.assertions(1);

    expect(todayMenuOf(samplePlan(), new Date('2026-12-28T08:00:00Z'), [])).toMatchObject({ after: [], done: [] });
  });

  it('Then the meals of yesterday to ask about come after the ones of today, and the others are not there', () => {
    expect.assertions(2);
    const doneOf = (...asked: string[]): string[] =>
      // Tuesday, after dinner.
      todayMenuOf(PLAN, new Date('2026-12-29T21:00:00Z'), asked).done.map(({ near }) => near);

    expect(doneOf('/settimana/2026-12-28/cena')).toEqual(['oggi a cena', 'ieri a cena']);
    expect(doneOf()).toEqual(['oggi a cena']);
  });
});

describe('Given how the recipes of a plan turned out', () => {
  const LAST: Outcome = { day: '2026-12-29', rating: 'good', note: 'Less salt' };

  it('Then every dish of the recipe has the outcome of its own day, and the last one', () => {
    expect.assertions(3);

    const { days } = ratedPlanOf(PLAN, ratedRecipe(LAST));

    expect(days[0]?.lunch?.dishes).toEqual([{ ...PASTA, lastOutcome: LAST }]);
    expect(days[1]?.dinner).toEqual({ servings: 2, dishes: [{ ...PASTA, lastOutcome: LAST, outcome: LAST }, SALAD] });
    expect([days[0]?.dinner, days[2]]).toEqual([PLAN.days[0]?.dinner, PLAN.days[2]]);
  });

  it('Then one that is taken back goes away from the plan', () => {
    expect.assertions(1);

    expect(ratedPlanOf(ratedPlanOf(PLAN, ratedRecipe(LAST)), ratedRecipe())).toEqual(PLAN);
  });

  it('Then the meals to ask about are the ones whose main dish has none', () => {
    expect.assertions(2);

    expect(unratedMealsOf()).toEqual([]);

    expect(unratedMealsOf(ratedPlanOf(PLAN, ratedRecipe(LAST)))).toEqual([
      '/settimana/2026-12-28/pranzo',
      '/settimana/2026-12-28/cena',
      '/settimana/2026-12-31/pranzo',
    ]);
  });
});

describe('Given a meal', () => {
  const FILLED = mealCardOf({ day: '2026-12-29', meal: 'dinner' }, planned(2, PASTA, SALAD));
  const EMPTY = mealCardOf({ day: '2026-12-30', meal: 'lunch' });

  it('Then it says what it is, when it is and where its page is', () => {
    expect.assertions(2);

    expect(FILLED).toEqual({
      day: '2026-12-29',
      meal: 'dinner',
      label: 'Cena',
      name: 'la cena di martedì 29 dicembre',
      when: 'Mar 29 a cena',
      path: '/settimana/2026-12-29/cena',
      servings: 2,
      dishes: [PASTA, SALAD],
      main: PASTA,
      sides: [SALAD],
      facts: 'Italy · 25 min',
    });
    expect(EMPTY).toMatchObject({ name: 'il pranzo di mercoledì 30 dicembre', servings: 0, dishes: [], facts: '' });
  });

  it('Then another meal can have what it has, and its own card brings it back', () => {
    expect.assertions(3);

    expect(mealChangeOf(EMPTY, FILLED)).toEqual({
      day: '2026-12-30',
      meal: 'lunch',
      servings: 2,
      recipes: ['lemon-pasta', 'green-salad'],
    });
    expect(mealChangeOf(FILLED, EMPTY)).toEqual({ day: '2026-12-29', meal: 'dinner', recipes: [] });
    expect(mealChangeOf(FILLED, FILLED)).toMatchObject({ day: '2026-12-29', recipes: ['lemon-pasta', 'green-salad'] });
  });

  it('Then what happened when something was put there reads in few words', () => {
    expect.assertions(3);

    expect(placedTextOf('Leek soup', EMPTY, true)).toBe('Leek soup: ora è Mer 30 a pranzo');
    expect(placedTextOf('Leek soup', FILLED, true)).toBe('Scambiati: Leek soup e Lemon pasta');
    expect(placedTextOf('Leek soup', FILLED, false)).toBe('Leek soup: ora è Mar 29 a cena, al posto di Lemon pasta');
  });
});
