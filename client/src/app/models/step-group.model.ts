import type { StepLine } from './step-line.model';

/** The steps of one part of a recipe, such as the sauce. */
export interface StepGroup {
  /** The part's name; none when the recipe does not name it. */
  section: string | undefined;
  /** The steps, in order. */
  lines: readonly StepLine[];
}
