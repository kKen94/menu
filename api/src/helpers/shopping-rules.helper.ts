import { CONSTANTS } from '@constants';
import type { FieldProblem, ShoppingAdditions, ShoppingStatusChange } from '@models';
import { blankProblems, rangeProblems, repeatedProblems } from './field-problems.helper.ts';

/**
 * Checks what goes in the shopping list.
 *
 * @param additions - the recipes, each with the servings asked, and the other things to buy.
 * @returns every field that breaks a rule; empty when there is none.
 */
export function shoppingAdditionProblems({ recipes, items }: ShoppingAdditions): FieldProblem[] {
  return [
    ...recipes.flatMap(({ servings }, index) =>
      rangeProblems(`recipes.${index}.servings`, servings, CONSTANTS.RECIPE.SERVINGS, 'the number of servings'),
    ),
    ...repeatedProblems(
      'recipes',
      recipes.map(({ id }) => id),
    ),
    ...items.flatMap((item, index) =>
      (['name', 'amountText', 'note'] as const).flatMap(field => blankProblems(`items.${index}.${field}`, item[field])),
    ),
    ...repeatedProblems(
      'items',
      items.map(({ name }) => name),
    ),
  ];
}

/**
 * Checks how some lines of the shopping list are said to be now: each line once, or it would be two things at a time.
 *
 * @param changes - the lines, each with its status.
 * @returns every line that comes back; empty when there is none.
 */
export function shoppingStatusProblems(changes: readonly ShoppingStatusChange[]): FieldProblem[] {
  return repeatedProblems(
    'items',
    changes.map(({ id }) => String(id)),
  );
}
