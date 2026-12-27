import { BadRequestError, type FieldProblem, type Limits } from '@models';

/**
 * Refuses data that breaks the rules, with every problem at once, so that one more try is enough (M3).
 *
 * The message carries them all, because an MCP caller reads the message alone; `errors` lists them by field too, in the
 * shape of a failed validation (helpers/to-http-error.helper.ts), for a page to show each beside its field.
 *
 * @param problems - the fields that break a rule; with none, nothing happens.
 * @throws BadRequestError when there is a problem.
 */
export function refuseProblems(problems: readonly FieldProblem[]): void {
  if (problems.length === 0) return;
  const validations: Record<string, string[]> = {};
  for (const { field, problem } of problems) (validations[field] ??= []).push(`${field} ${problem}`);
  throw new BadRequestError(problems.map(({ field, problem }) => `${field} ${problem}`).join('; '), { validations });
}

/**
 * Checks that a text, when it is there, holds something.
 *
 * @param field - where the text is.
 * @param text - the text; `null` or left out when there is none.
 * @returns the problem, in a list to spread; empty when there is none.
 */
export function blankProblems(field: string, text: string | null | undefined): FieldProblem[] {
  return text?.trim() === '' ? [{ field, problem: 'is blank: write it, or leave it out' }] : [];
}

/**
 * Checks that a text, when it is there, is not too long.
 *
 * @param field - where the text is.
 * @param text - the text; left out when there is none.
 * @param max - how many characters it may have.
 * @returns the problem, in a list to spread; empty when there is none.
 */
export function lengthProblems(field: string, text: string | undefined, max: number): FieldProblem[] {
  if (text === undefined || text.length <= max) return [];
  return [{ field, problem: `has ${text.length} characters: it can have ${max} at most` }];
}

/**
 * Checks that a whole number, when it is there, is within its limits.
 *
 * @param field - where the number is.
 * @param value - the number; `null` or left out when there is none.
 * @param limits - the smallest and the largest value it may have.
 * @param what - what the number is, such as `the heat level`.
 * @returns the problem, in a list to spread; empty when there is none.
 */
export function rangeProblems(
  field: string,
  value: number | null | undefined,
  { MIN, MAX }: Limits,
  what: string,
): FieldProblem[] {
  if (value === null || value === undefined) return [];
  if (Number.isInteger(value) && value >= MIN && value <= MAX) return [];
  return [{ field, problem: `is ${value}: ${what} goes from ${MIN} to ${MAX}, in whole numbers` }];
}

/**
 * Checks that a list, when it is there, holds each thing once, whatever its capitals.
 *
 * @param field - where the list is.
 * @param values - the list; left out when there is none.
 * @returns one problem for each value that comes back.
 */
export function repeatedProblems(field: string, values: readonly string[] | undefined): FieldProblem[] {
  const seen = new Set<string>();
  return (values ?? []).flatMap((value, index) => {
    const plain = value.trim().toLowerCase();
    if (!seen.has(plain)) {
      seen.add(plain);
      return [];
    }
    return [{ field: `${field}.${index}`, problem: 'repeats an earlier one: each goes once' }];
  });
}
