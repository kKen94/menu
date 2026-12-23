/**
 * Why something did not load: no answer came (`offline`), the login has expired (`signed-out`), it does not exist
 * (`missing`), or the answer was any other error (`failed`).
 */
export type LoadProblem = 'offline' | 'signed-out' | 'missing' | 'failed';
