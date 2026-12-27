import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { planOf } from '@helpers';
import { NotFoundError } from '@models';
import { planRepository } from '@repositories';
import { PlanService, recipeService } from '@services';
import { sampleChange, sampleMeal } from '../support/sample-plan.ts';
import { sampleSavedRecipe } from '../support/sample-recipe.ts';

// The repository is replaced here, at the service's edge: its own spec checks the queries on a real Postgres.
describe('Given the plan service', () => {
  /** What the database holds, whatever the days asked. */
  const saved = [sampleMeal()];

  beforeEach(() => {
    // 00:30 of Monday 28 December in Rome: it is still Sunday, the week before, in UTC.
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-27T23:30:00Z') });
    vi.spyOn(planRepository, 'list').mockResolvedValue(saved);
    vi.spyOn(planRepository, 'put').mockResolvedValue();
    vi.spyOn(recipeService, 'get').mockImplementation(async id =>
      Promise.resolve(sampleSavedRecipe({ id, servings: id === 'toast' ? 1 : 3 })),
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('When seven days are read', () => {
    it('Then they start with the day given, and the one after the last is where the reading stops', async () => {
      expect.assertions(2);

      await expect(new PlanService().read('2026-12-31')).resolves.toStrictEqual(planOf('2026-12-31', saved));
      expect(planRepository.list).toHaveBeenCalledExactlyOnceWith('2026-12-31', '2027-01-07');
    });

    it('Then without a day they start with the Monday of this week, in Rome', async () => {
      expect.assertions(1);

      await new PlanService().read();

      expect(planRepository.list).toHaveBeenCalledExactlyOnceWith('2026-12-28', '2027-01-04');
    });

    it('Then what is not a day is a 400, and nothing is read', async () => {
      expect.assertions(2);

      await expect(new PlanService().read('2026-02-30')).rejects.toMatchObject({
        statusCode: 400,
        message: 'from is not a day: write it as year, month and day, such as "2026-12-28"',
      });
      expect(planRepository.list).not.toHaveBeenCalled();
    });
  });

  describe('When the week of a day is read', () => {
    it.each([
      ['of a Sunday, it goes from the Monday before', '2027-01-03', '2026-12-28'],
      ['of no day, it is the week of today', undefined, '2026-12-28'],
    ])('Then %s', async (_case, day, monday) => {
      expect.assertions(1);

      await expect(new PlanService().readWeek(day)).resolves.toStrictEqual(planOf(monday, saved));
    });

    it('Then what is not a day is a 400', async () => {
      expect.assertions(1);

      await expect(new PlanService().readWeek('Monday')).rejects.toMatchObject({
        statusCode: 400,
        message: 'day is not a day: write it as year, month and day, such as "2026-12-28"',
      });
    });
  });

  describe('When some meals are said to be something else', () => {
    it('Then they are saved together, each for the servings given or for as many as its first recipe', async () => {
      expect.assertions(3);
      const changes = [
        sampleChange({ recipes: ['stew', 'toast'] }),
        sampleChange({ meal: 'dinner', servings: 4 }),
        sampleChange({ day: '2026-12-29', recipes: [] }),
      ];

      await expect(new PlanService().change(changes)).resolves.toStrictEqual(planOf('2026-12-28', saved));
      expect(planRepository.put).toHaveBeenCalledExactlyOnceWith([
        { day: '2026-12-28', meal: 'lunch', servings: 3, recipes: ['stew', 'toast'] },
        { day: '2026-12-28', meal: 'dinner', servings: 4, recipes: ['toast'] },
        { day: '2026-12-29', meal: 'lunch', servings: 1, recipes: [] },
      ]);
      expect(recipeService.get, 'each recipe is looked for once').toHaveBeenCalledTimes(2);
    });

    it('Then what comes back is the week of the first meal, or the days asked', async () => {
      expect.assertions(1);
      const service = new PlanService();

      await service.change([sampleChange({ day: '2027-01-10' }), sampleChange()]);
      await service.change([sampleChange()], '2026-12-31');

      expect(vi.mocked(planRepository.list).mock.calls).toEqual([
        ['2027-01-04', '2027-01-11'],
        ['2026-12-31', '2027-01-07'],
      ]);
    });

    it('Then no meal at all is a 400, and nothing is saved', async () => {
      expect.assertions(2);

      await expect(new PlanService().change([])).rejects.toMatchObject({
        statusCode: 400,
        message: 'There is nothing to change: give at least one meal',
      });
      expect(planRepository.put).not.toHaveBeenCalled();
    });

    it('Then what breaks a rule is a 400, the days asked among it, and nothing is saved', async () => {
      expect.assertions(2);

      await expect(new PlanService().change([sampleChange({ servings: 21 })], 'today')).rejects.toMatchObject({
        statusCode: 400,
        message:
          'meals.0.servings is 21: the number of servings goes from 1 to 20, in whole numbers; ' +
          'from is not a day: write it as year, month and day, such as "2026-12-28"',
      });
      expect(planRepository.put).not.toHaveBeenCalled();
    });

    it('Then a recipe that does not exist is its 404, and nothing is saved', async () => {
      expect.assertions(2);
      const failure = new NotFoundError('There is no recipe with the id "toast"');
      vi.spyOn(recipeService, 'get').mockRejectedValue(failure);

      await expect(new PlanService().change([sampleChange()])).rejects.toBe(failure);
      expect(planRepository.put).not.toHaveBeenCalled();
    });
  });
});
