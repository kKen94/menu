import { CONSTANTS } from '@constants';
import type { Plan, PlanProtein, PlannedMeal, SavedMeal } from '@models';
import { addDays } from './days.helper.ts';

/**
 * Lays the planned meals out in the seven days that start with one, and counts the proteins they give one person (S3): the
 * portions of a recipe are already for one, so the servings of the meal do not count.
 *
 * @param from - the first day.
 * @param meals - what is planned for those days.
 * @returns the seven days, with what is planned for each lunch and each dinner, and the proteins.
 */
export function planOf(from: string, meals: readonly SavedMeal[]): Plan {
  const plannedFor = (wantedDay: string, wantedMeal: SavedMeal['meal']): PlannedMeal | null => {
    const planned = meals.find(({ day, meal }) => day === wantedDay && meal === wantedMeal);
    return planned ? { servings: planned.servings, dishes: planned.dishes } : null;
  };
  return {
    days: Array.from({ length: CONSTANTS.PLAN.DAYS }, (_, index) => {
      const day = addDays(from, index);
      return { day, lunch: plannedFor(day, 'lunch'), dinner: plannedFor(day, 'dinner') };
    }),
    proteins: planProteins(meals),
  };
}

/**
 * @param meals - some meals.
 * @returns for each protein food, the portions the meals give one person and the ones the guidelines suggest a week.
 */
function planProteins(meals: readonly SavedMeal[]): PlanProtein[] {
  const eaten = meals.flatMap(({ dishes }) => dishes.flatMap(({ proteins }) => proteins));
  return CONSTANTS.RECIPE.PROTEIN_FOODS.map(food => ({
    food,
    portions: eaten.filter(protein => protein.food === food).reduce((sum, { portions }) => sum + portions, 0),
    weekly: CONSTANTS.PLAN.WEEKLY_PORTIONS[food],
  }));
}
