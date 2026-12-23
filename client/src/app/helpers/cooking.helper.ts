import { CONSTANTS } from '@constants';
import type { Cooking } from '@models';

/**
 * Keeps the recipes that are still being cooked: the ones changed in the last hours.
 *
 * @param cookings - how far each recipe is, by its id.
 * @param now - the time, from `CLOCK`.
 * @returns the ones to keep.
 */
export function recentCookingsOf(
  cookings: Readonly<Record<string, Cooking>>,
  now: Date,
): Readonly<Record<string, Cooking>> {
  const oldest = now.getTime() - CONSTANTS.COOKING_KEPT_HOURS * 3_600_000;
  return Object.fromEntries(Object.entries(cookings).filter(([, { at }]) => at > oldest));
}

/**
 * Reads how far each recipe is from what the browser kept, which an older release or another hand may have written.
 *
 * @param saved - the text the browser kept; null when there is none.
 * @returns how far each recipe is, by its id, without what is not written as the app writes it.
 */
export function cookingsOf(saved: string | null): Readonly<Record<string, Cooking>> {
  try {
    const parsed: unknown = JSON.parse(saved ?? '{}');
    if (typeof parsed !== 'object' || parsed === null) return {};
    return Object.fromEntries(
      Object.entries(parsed).filter((entry): entry is [string, Cooking] => isCooking(entry[1])),
    );
  } catch {
    return {};
  }
}

/**
 * @param value - what the browser kept of a recipe.
 * @returns whether it has the fields the app writes, each of its own type.
 */
function isCooking(value: unknown): value is Cooking {
  if (typeof value !== 'object' || value === null) return false;
  const { at, servings, done } = value as Record<string, unknown>;
  const isServings =
    servings === undefined ||
    (Number.isInteger(servings) &&
      Number(servings) >= CONSTANTS.SERVINGS.MIN &&
      Number(servings) <= CONSTANTS.SERVINGS.MAX);
  return typeof at === 'number' && isServings && Array.isArray(done) && done.every(number => Number.isInteger(number));
}
