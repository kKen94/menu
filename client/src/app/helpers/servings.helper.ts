import { CONSTANTS } from '@constants';

/**
 * Reads the servings from the page's address, which anybody can write.
 *
 * @param value - the parameter's value.
 * @returns the servings; nothing when it is not a number of servings there can be.
 */
export function servingsIn(value: unknown): number | undefined {
  const servings = typeof value === 'string' ? Number(value) : NaN;
  const { MIN, MAX } = CONSTANTS.SERVINGS;
  return Number.isInteger(servings) && servings >= MIN && servings <= MAX ? servings : undefined;
}
