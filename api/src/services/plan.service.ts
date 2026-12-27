import { CONSTANTS } from '@constants';
import { addDays, dayProblems, mealChangeProblems, mondayOf, planOf, refuseProblems, todayInRome } from '@helpers';
import { BadRequestError, type MealChange, type Plan } from '@models';
import { planRepository } from '@repositories';
import { recipeService } from './recipe.service.ts';

/**
 * The weekly plan (ADR 0019): what there is for each lunch and each dinner, and for how many, which the app and Claude
 * write. A change says what a meal is from now on, so it can be made twice with the same result.
 */
export class PlanService {
  /**
   * Reads seven days of the plan.
   *
   * @param from - the first day, as `YYYY-MM-DD`; without it, the Monday of this week.
   * @returns the days, one after the other, and the proteins their meals give one person.
   * @throws BadRequestError when it is not a day.
   */
  async read(from = mondayOf(todayInRome())): Promise<Plan> {
    refuseProblems(dayProblems('from', from));
    return planOf(from, await planRepository.list(from, addDays(from, CONSTANTS.PLAN.DAYS)));
  }

  /**
   * Reads the week a day is in, from Monday to Sunday (S2).
   *
   * @param day - any day of the week, as `YYYY-MM-DD`; without it, today.
   * @returns the week.
   * @throws BadRequestError when it is not a day.
   */
  async readWeek(day = todayInRome()): Promise<Plan> {
    refuseProblems(dayProblems('day', day));
    return this.read(mondayOf(day));
  }

  /**
   * Says what some meals are from now on, whatever they were. To swap two meals, each is said to be the other.
   *
   * @param changes - the meals, each once.
   * @param from - the first of the seven days to give back; without it, the Monday of the week the first meal is in.
   * @returns those seven days, as they are now.
   * @throws BadRequestError when there is no meal, or something breaks a rule: then nothing changes.
   * @throws NotFoundError when there is no recipe with one of the ids: then nothing changes.
   */
  async change(changes: readonly MealChange[], from?: string): Promise<Plan> {
    const [first] = changes;
    if (!first) throw new BadRequestError('There is nothing to change: give at least one meal');
    refuseProblems([...mealChangeProblems(changes), ...(from === undefined ? [] : dayProblems('from', from))]);
    const recipes = await Promise.all(
      [...new Set(changes.flatMap(change => change.recipes))].map(id => recipeService.get(id)),
    );
    const usualServings = new Map(recipes.map(({ id, servings }) => [id, servings]));
    await planRepository.put(
      changes.map(change => ({
        ...change,
        servings: change.servings ?? usualServings.get(change.recipes[0] ?? '') ?? CONSTANTS.RECIPE.SERVINGS.MIN,
      })),
    );
    return this.read(from ?? mondayOf(first.day));
  }
}

/** The instance the controllers and the MCP tools use. */
export const planService = new PlanService();
