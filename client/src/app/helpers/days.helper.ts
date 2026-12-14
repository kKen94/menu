import { CONSTANTS } from '@constants';

/** Reads a moment's year, month and day in Rome, as parts: a locale's date pattern can change between browsers. */
const ROME_DATE = new Intl.DateTimeFormat('en-US', {
  timeZone: CONSTANTS.TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Writes a day the way the pages show it. A day is read at noon UTC, which is the same day in every time zone. */
const DAY_LABEL = new Intl.DateTimeFormat(CONSTANTS.LOCALE, {
  timeZone: 'UTC',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

/**
 * The day it is in Rome at a moment: the menu's days are Rome's, wherever the phone is (ADR 0014).
 *
 * @param moment - the moment, from {@link CLOCK}.
 * @returns the day, as `YYYY-MM-DD`.
 */
export function romeDayOf(moment: Date): string {
  // The three options above make formatToParts return these three parts, every time.
  const { year, month, day } = Object.fromEntries(
    ROME_DATE.formatToParts(moment).map(({ type, value }) => [type, value]),
  ) as Record<'year' | 'month' | 'day', string>;
  return `${year}-${month}-${day}`;
}

/**
 * How the pages write a day.
 *
 * @param day - the day, as `YYYY-MM-DD`.
 * @returns the weekday, the day of the month and the month, in Italian: `lunedì 14 dicembre`.
 * @throws Error when `day` is not a day that exists, written as `YYYY-MM-DD`.
 */
export function dayLabelOf(day: string): string {
  const noon = new Date(`${day}T12:00:00Z`);
  // A day that does not exist, such as 2026-02-30, rolls over into the next month in some browsers: the round trip
  // catches it, and anything not written as YYYY-MM-DD.
  if (Number.isNaN(noon.getTime()) || noon.toISOString().slice(0, 10) !== day) {
    throw new Error(`Not a day written as YYYY-MM-DD: '${day}'.`);
  }
  return DAY_LABEL.format(noon);
}
