import type { StepLine } from '@models';
import { SAMPLE_RECIPE } from '../mocks/recipe.mock';

/**
 * Makes a step that takes some time, as the page of the sample recipe has it.
 *
 * @param number - its number, from 1.
 * @param durationSeconds - how long it takes; nothing when the recipe does not say.
 * @returns the step in its place.
 */
export function stepLine(number: number, durationSeconds?: number): StepLine {
  const step = { ...SAMPLE_RECIPE.steps[0], kind: 'cook' as const, text: `Step ${number} of it all.`, durationSeconds };
  return { number, step, duration: '', done: false, current: false };
}
