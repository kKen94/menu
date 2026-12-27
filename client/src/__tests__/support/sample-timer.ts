import type { StepLine, Timer } from '@models';
import { SAMPLE_RECIPE } from './sample-recipe';

/** Noon in Rome, on 14 December 2026, in milliseconds since 1970. */
export const NOON = Date.parse('2026-12-14T11:00:00Z');

/** The timer of the first step of the sample recipe, eight minutes, started at noon. */
export const SAMPLE_TIMER: Timer = {
  id: '0b5a6f0e-6d0e-4c55-9d3c-0e6f2a7f4b11',
  recipeId: 'lemon-pasta',
  recipeTitle: 'Lemon pasta',
  step: 1,
  label: 'Boil the pasta',
  endsAt: NOON + 480_000,
  pausedAt: null,
};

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
