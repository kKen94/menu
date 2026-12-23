import type { RecipeStep } from './recipe-step.type';

/** A step in its place in the recipe, with how far the cooking is. */
export interface StepLine {
  /** Its number in the whole recipe, from 1. */
  number: number;
  /** What to do. */
  step: RecipeStep;
  /** How long it takes, in words; empty when the recipe does not say. */
  duration: string;
  /** Whether it is done. */
  done: boolean;
  /** Whether it is the one to do now: the first that is not done. */
  current: boolean;
}
