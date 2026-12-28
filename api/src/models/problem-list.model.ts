/** Where a check says what is wrong, so that every problem comes out at once: what Zod hands to a transform is one. */
export interface ProblemList {
  /**
   * Adds a problem.
   *
   * @param problem - what is wrong, as a sentence.
   */
  addIssue(problem: string): void;
}
