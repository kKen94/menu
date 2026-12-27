import type { CONSTANTS } from '@constants';

/** How a dish turned out: good as it is, all right, or to do again in another way. */
type Rating = (typeof CONSTANTS.OUTCOME.RATINGS)[number];

/** How a recipe turned out on a day it was made (E1, ADR 0020). */
export interface Outcome {
  /** The day, as `YYYY-MM-DD` (ADR 0014). */
  day: string;
  rating: Rating;
  /** A few words, such as what to change the next time. */
  note: string | null;
}
