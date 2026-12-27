import type { Outcome } from './outcome.type';

/** How a recipe turned out on a day, as the pages show it. */
export interface OutcomeRow extends Outcome {
  /** The day, in words: `oggi`, `ieri`, `domenica 20 dicembre`. */
  label: string;
}
