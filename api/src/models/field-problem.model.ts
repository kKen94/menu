/** The smallest and the largest value a whole number may have, as CONSTANTS holds them. */
export interface Limits {
  readonly MIN: number;
  readonly MAX: number;
}

/** A field that breaks one of the services' rules. */
export interface FieldProblem {
  /** Where it is in the data, such as `steps.0.heatLevel`: the way every refusal names a field. */
  field: string;
  /** What is wrong with it and what it takes, as the rest of a sentence that starts with the field. */
  problem: string;
}
