import { CONSTANTS } from '@constants';

/**
 * How a day is read from a moment, in Rome, and how the pages write one. A day to write is read at noon UTC, which is
 * the same day in every time zone, and written in UTC: no zone is involved.
 */
export const DAY_FORMATS = {
  /** Reads a moment's year, month and day in Rome, as parts: a locale's date pattern can change between browsers. */
  romeDate: new Intl.DateTimeFormat('en-US', {
    timeZone: CONSTANTS.TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }),
  /** Reads the hour of a moment in Rome. */
  romeHour: new Intl.DateTimeFormat('en-US', {
    timeZone: CONSTANTS.TIME_ZONE,
    hour: 'numeric',
    hourCycle: 'h23',
  }),
  /** The whole day: `lunedì 14 dicembre`. */
  label: new Intl.DateTimeFormat(CONSTANTS.LOCALE, { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }),
  /** A day in a few letters, as a column of the week has it: `lun 14`. */
  short: new Intl.DateTimeFormat(CONSTANTS.LOCALE, { timeZone: 'UTC', weekday: 'short', day: 'numeric' }),
  /** The weekday alone. */
  weekday: new Intl.DateTimeFormat(CONSTANTS.LOCALE, { timeZone: 'UTC', weekday: 'long' }),
  /** A day without its weekday, as the two ends of a week have it: `28 dicembre`. */
  dayAndMonth: new Intl.DateTimeFormat(CONSTANTS.LOCALE, { timeZone: 'UTC', day: 'numeric', month: 'long' }),
} as const;
