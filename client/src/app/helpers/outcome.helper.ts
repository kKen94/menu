import { CONSTANTS } from '@constants';
import type { Outcome, OutcomeRow, RecipeSummary } from '@models';
import { isDay, pastDayLabelOf } from './days.helper';

/**
 * Lays out how a recipe turned out on a day, as the pages show it.
 *
 * @param outcome - how it turned out.
 * @param today - today, in Rome.
 * @returns the outcome, with its day in words.
 */
export function outcomeRowOf(outcome: Outcome, today: string): OutcomeRow {
  return { ...outcome, label: pastDayLabelOf(outcome.day, today) };
}

/**
 * Says how a recipe turned out the last time, beside its other facts.
 *
 * @param recipe - the recipe, as a list knows it.
 * @returns the word for it; none when nobody has said so yet.
 */
export function ratingLabelsOf({ lastOutcome }: RecipeSummary): readonly string[] {
  return lastOutcome ? [CONSTANTS.RATING_LABELS[lastOutcome.rating]] : [];
}

/**
 * Reads the day a recipe was made from the page's address, which anybody can write.
 *
 * @param value - the parameter's value.
 * @param today - today, in Rome.
 * @returns the day; today when it is not one, or it is still to come.
 */
export function outcomeDayOf(value: unknown, today: string): string {
  return typeof value === 'string' && isDay(value) && value <= today ? value : today;
}
