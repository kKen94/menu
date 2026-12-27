import { CONSTANTS } from '@constants';
import type { FieldProblem, MealChange } from '@models';
import { dayProblems } from './days.helper.ts';
import { rangeProblems, repeatedProblems } from './field-problems.helper.ts';

/**
 * Checks what some meals are said to be from now on: each once, or it would be two things at a time.
 *
 * @param changes - the meals.
 * @returns every field that breaks a rule; empty when there is none.
 */
export function mealChangeProblems(changes: readonly MealChange[]): FieldProblem[] {
  return [
    ...changes.flatMap(({ day, servings, recipes }, index) => [
      ...dayProblems(`meals.${index}.day`, day),
      ...rangeProblems(`meals.${index}.servings`, servings, CONSTANTS.RECIPE.SERVINGS, 'the number of servings'),
      ...repeatedProblems(`meals.${index}.recipes`, recipes),
    ]),
    ...repeatedProblems(
      'meals',
      changes.map(({ day, meal }) => `${day} ${meal}`),
    ),
  ];
}
