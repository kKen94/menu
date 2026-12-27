import { CONSTANTS } from '@constants';
import type { FieldProblem } from '@models';

/**
 * The days of the calendar, written `YYYY-MM-DD` (ADR 0014). A day has no time and no time zone, so nothing can move it to
 * the one before; only "today" needs a zone, and it is always Rome's.
 */

/**
 * @returns the day it is now in Rome, whatever the time zone of the server.
 */
export function todayInRome(): string {
  return Temporal.Instant.fromEpochMilliseconds(Date.now())
    .toZonedDateTimeISO(CONSTANTS.TIME_ZONE)
    .toPlainDate()
    .toString();
}

/**
 * @param day - a day.
 * @param days - how many days later; fewer than 0 for a day before.
 * @returns that day.
 */
export function addDays(day: string, days: number): string {
  return Temporal.PlainDate.from(day).add({ days }).toString();
}

/**
 * @param day - a day.
 * @returns the Monday of its week, which goes from Monday to Sunday (S2): the day itself, when it is a Monday.
 */
export function mondayOf(day: string): string {
  return addDays(day, 1 - Temporal.PlainDate.from(day).dayOfWeek);
}

/**
 * Checks that a text is a day of the calendar, which 30 February is not.
 *
 * @param field - where the day is.
 * @param day - the text.
 * @returns the problem, in a list to spread; empty when there is none.
 */
export function dayProblems(field: string, day: string): FieldProblem[] {
  if (CONSTANTS.PLAN.DAY_PATTERN.test(day)) {
    try {
      Temporal.PlainDate.from(day);
      return [];
    } catch {
      // The numbers are in their places, but no month has such a day: the answer is the one below.
    }
  }
  return [{ field, problem: 'is not a day: write it as year, month and day, such as "2026-12-28"' }];
}
