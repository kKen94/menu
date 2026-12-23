import type { LoadProblem } from './load-problem.type';

/** Something the api gives, as a page shows it while it loads, once it is there, and when it fails. */
export interface Loadable<T> {
  /** The last answer that arrived: it stays while another is on its way, and when that one fails. */
  value: T | undefined;
  /** Whether the value answers what was asked last; when not, it is an older answer, or there is none yet. */
  answered: boolean;
  /** Whether an answer is on its way. */
  loading: boolean;
  /** Why the last request failed; nothing when it did not. */
  problem: LoadProblem | undefined;
}
