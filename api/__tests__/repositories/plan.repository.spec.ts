import { eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { plannedMeals, recipes } from '@db';
import { deps, initDeps } from '@deps';
import type { Deps, SavedMeal } from '@models';
import { PlanRepository, outcomeRepository, recipeRepository } from '@repositories';
import { sampleOutcome } from '../support/sample-outcome.ts';
import { sampleRecipe } from '../support/sample-recipe.ts';
import { type TestDatabase, createTestDatabase } from '../support/test-database.ts';

// On a real Postgres: what matters here is which meals each query touches, and which it leaves alone.
describe('Given the plan repository', () => {
  let bound: Deps;
  let testDatabase: TestDatabase;
  const repository = new PlanRepository();
  /** A lunch with a side dish, and the dinner of the same day. */
  const LUNCH = { day: '2026-12-28', meal: 'lunch', servings: 1, recipes: ['soup', 'toast'] } as const;
  const DINNER = { day: '2026-12-28', meal: 'dinner', servings: 2, recipes: ['stew'] } as const;

  beforeAll(async () => {
    bound = deps();
    testDatabase = await createTestDatabase();
  });

  beforeEach(async () => {
    initDeps({ ...bound, database: testDatabase.database });
    await testDatabase.database.delete(plannedMeals);
    await testDatabase.database.delete(recipes);
    await recipeRepository.insert(sampleRecipe({ id: 'soup', title: 'Soup' }));
    await recipeRepository.insert(sampleRecipe({ id: 'stew', title: 'Stew', proteins: [] }));
    await recipeRepository.insert(sampleRecipe({ id: 'toast', title: 'Toast', subtitle: null, proteins: [] }));
  });

  afterEach(() => {
    initDeps(bound);
  });

  afterAll(async () => {
    await testDatabase.drop();
  });

  /**
   * @param from - the first day.
   * @param until - the day after the last one.
   * @returns the meals planned for those days, each as its place, its servings and its dishes.
   */
  async function plan(from = '2026-12-01', until = '2027-02-01'): Promise<string[]> {
    const meals: SavedMeal[] = await repository.list(from, until);
    return meals.map(
      ({ day, meal, servings, dishes }) => `${day} ${meal} for ${servings}: ${dishes.map(({ id }) => id).join(', ')}`,
    );
  }

  describe('When the plan is read', () => {
    it('Then it is empty before anything is planned', async () => {
      expect.assertions(1);

      await expect(repository.list('2026-12-28', '2027-01-04')).resolves.toEqual([]);
    });

    it('Then a dish comes back as a list shows its recipe, with its proteins', async () => {
      expect.assertions(1);
      await repository.put([LUNCH]);

      await expect(repository.list('2026-12-28', '2026-12-29')).resolves.toStrictEqual([
        {
          day: '2026-12-28',
          meal: 'lunch',
          servings: 1,
          dishes: [
            {
              id: 'soup',
              title: 'Soup',
              subtitle: 'One pot, and an egg that sets in the broth',
              cuisine: 'Italia',
              tags: ['Soup', 'Quick'],
              track: 'tradition',
              stimuli: ['hands', 'palate'],
              audience: 'for_two',
              servings: 2,
              totalMinutes: 25,
              lastOutcome: null,
              proteins: [
                { food: 'legumes', portions: 0.5 },
                { food: 'eggs', portions: 1 },
              ],
              outcome: null,
            },
            {
              id: 'toast',
              title: 'Toast',
              subtitle: null,
              cuisine: 'Italia',
              tags: ['Soup', 'Quick'],
              track: 'tradition',
              stimuli: ['hands', 'palate'],
              audience: 'for_two',
              servings: 2,
              totalMinutes: 25,
              lastOutcome: null,
              proteins: [],
              outcome: null,
            },
          ],
        },
      ]);
    });

    it('Then a dish says how it turned out that day, and the last day it was made', async () => {
      expect.assertions(1);
      const that = sampleOutcome({ day: '2026-12-28' });
      const last = sampleOutcome({ day: '2027-01-02', rating: 'good', note: null });
      await repository.put([LUNCH, { ...LUNCH, day: '2026-12-29' }]);
      await outcomeRepository.put('soup', that);
      await outcomeRepository.put('soup', last);
      await outcomeRepository.put('toast', sampleOutcome({ day: '2026-12-01' }));

      const meals = await repository.list('2026-12-28', '2026-12-30');

      expect(
        meals.map(({ dishes }) => dishes.map(({ id, outcome, lastOutcome }) => ({ id, outcome, lastOutcome }))),
      ).toStrictEqual([
        [
          { id: 'soup', outcome: that, lastOutcome: last },
          { id: 'toast', outcome: null, lastOutcome: sampleOutcome({ day: '2026-12-01' }) },
        ],
        [
          { id: 'soup', outcome: null, lastOutcome: last },
          { id: 'toast', outcome: null, lastOutcome: sampleOutcome({ day: '2026-12-01' }) },
        ],
      ]);
    });

    it('Then the days go in order, lunch before dinner, and the one after the last is left out', async () => {
      expect.assertions(1);
      await repository.put([
        { ...LUNCH, day: '2027-01-04' },
        { ...LUNCH, day: '2027-01-03' },
        DINNER,
        LUNCH,
        { ...LUNCH, day: '2026-12-27' },
      ]);

      await expect(plan('2026-12-28', '2027-01-04')).resolves.toEqual([
        '2026-12-28 lunch for 1: soup, toast',
        '2026-12-28 dinner for 2: stew',
        '2027-01-03 lunch for 1: soup, toast',
      ]);
    });
  });

  describe('When a meal is said to be something else', () => {
    it('Then what was there gives way, and the other meals stay', async () => {
      expect.assertions(1);
      await repository.put([LUNCH, DINNER, { ...LUNCH, day: '2026-12-29' }]);

      await repository.put([{ ...LUNCH, servings: 3, recipes: ['toast', 'soup'] }]);

      await expect(plan()).resolves.toEqual([
        '2026-12-28 lunch for 3: toast, soup',
        '2026-12-28 dinner for 2: stew',
        '2026-12-29 lunch for 1: soup, toast',
      ]);
    });

    it('Then with no recipe it leaves the plan, and nothing is left of it', async () => {
      expect.assertions(2);
      await repository.put([LUNCH, DINNER]);

      await repository.put([
        { ...LUNCH, recipes: [] },
        { ...LUNCH, day: '2026-12-30', recipes: [] },
      ]);

      await expect(plan()).resolves.toEqual(['2026-12-28 dinner for 2: stew']);
      await expect(testDatabase.database.$count(plannedMeals)).resolves.toBe(1);
    });

    it('Then two meals can be swapped at once', async () => {
      expect.assertions(1);
      await repository.put([LUNCH, DINNER]);

      await repository.put([
        { ...DINNER, day: LUNCH.day, meal: LUNCH.meal },
        { ...LUNCH, day: DINNER.day, meal: DINNER.meal },
      ]);

      await expect(plan()).resolves.toEqual(['2026-12-28 lunch for 2: stew', '2026-12-28 dinner for 1: soup, toast']);
    });

    it('Then a recipe that is not there leaves the plan as it was', async () => {
      expect.assertions(2);
      await repository.put([LUNCH]);

      await expect(repository.put([DINNER, { ...LUNCH, recipes: ['unknown'] }])).rejects.toThrow(/planned_dishes/);
      await expect(plan()).resolves.toEqual(['2026-12-28 lunch for 1: soup, toast']);
    });

    it('Then the same call made twice at once leaves each meal once', async () => {
      expect.assertions(1);

      await Promise.all(Array.from({ length: 4 }, async () => repository.put([LUNCH, DINNER])));

      await expect(plan()).resolves.toEqual(['2026-12-28 lunch for 1: soup, toast', '2026-12-28 dinner for 2: stew']);
    });

    it('Then no meal at all changes nothing', async () => {
      expect.assertions(1);
      await repository.put([LUNCH]);

      await repository.put([]);

      await expect(plan()).resolves.toHaveLength(1);
    });
  });

  describe('When a recipe is deleted', () => {
    it('Then it leaves the meals that have it, and a meal that has nothing else is no longer planned', async () => {
      expect.assertions(1);
      await repository.put([LUNCH, DINNER, { ...LUNCH, day: '2026-12-29', recipes: ['toast'] }]);

      await testDatabase.database.delete(recipes).where(eq(recipes.id, 'toast'));

      await expect(plan()).resolves.toEqual(['2026-12-28 lunch for 1: soup', '2026-12-28 dinner for 2: stew']);
    });
  });
});
