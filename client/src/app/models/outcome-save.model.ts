import type { LoadProblem } from './load-problem.type';
import type { OutcomeChange } from './outcome-change.type';

/** Something said of a recipe's day, until the api has it. */
export interface OutcomeSave {
  /** The day, as `YYYY-MM-DD`. */
  day: string;
  /** What is said of it; nothing when what was said before is to be forgotten. */
  change?: OutcomeChange;
  /** Why it did not get through; nothing while it is on its way. */
  problem?: LoadProblem;
}
