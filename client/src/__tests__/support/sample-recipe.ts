import type { Outcome, Recipe } from '@models';
import { SAMPLE_RECIPE } from '../mocks/recipe.mock';

/**
 * The same recipe, once somebody has said how it turned out.
 *
 * @param outcomes - how it turned out, the last day first.
 * @returns the recipe, as the api answers.
 */
export function ratedRecipe(...outcomes: Outcome[]): Recipe {
  return { ...SAMPLE_RECIPE, outcomes, lastOutcome: outcomes[0] };
}
