import { PlannedDishDto, PlannedMealDto } from 'dto';
import type { PlannedMeal } from '@models';
import { toOutcomeDto } from './outcome.mapper.ts';
import { toRecipeSummaryDto } from './recipe-summary.mapper.ts';

/**
 * Turns what is planned for a meal into the dto the client reads.
 *
 * @param meal - what is planned; `null` when nothing is.
 * @returns the dto; `undefined`, which a response leaves out, when nothing is.
 */
export function toPlannedMealDto(meal: PlannedMeal | null): PlannedMealDto | undefined {
  if (!meal) return undefined;
  return Object.assign(new PlannedMealDto(), {
    servings: meal.servings,
    dishes: meal.dishes.map(dish =>
      Object.assign(new PlannedDishDto(), {
        ...toRecipeSummaryDto(dish),
        outcome: dish.outcome ? toOutcomeDto(dish.outcome) : undefined,
      } satisfies PlannedDishDto),
    ),
  } satisfies PlannedMealDto);
}
