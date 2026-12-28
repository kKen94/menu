import type { LoadProblem } from './load-problem.type';

/** Why Home Assistant is not connected: the api got no receipt from the address (`no_receipt`), or was not reached. */
export type HomeProblem = LoadProblem | 'no_receipt';
