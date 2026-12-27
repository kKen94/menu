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

/** Writes a day in a few letters, as a column of the week has it. */
const SHORT_DAY = new Intl.DateTimeFormat(CONSTANTS.LOCALE, { timeZone: 'UTC', weekday: 'short', day: 'numeric' });

/** Writes the weekday of a day. */
const WEEKDAY = new Intl.DateTimeFormat(CONSTANTS.LOCALE, { timeZone: 'UTC', weekday: 'long' });

/** Writes a day without its weekday, as the two ends of a week have it. */
const DAY_AND_MONTH = new Intl.DateTimeFormat(CONSTANTS.LOCALE, { timeZone: 'UTC', day: 'numeric', month: 'long' });

/** Reads the hour of a moment in Rome. */
const ROME_HOUR = new Intl.DateTimeFormat('en-US', {
  timeZone: CONSTANTS.TIME_ZONE,
  hour: 'numeric',
  hourCycle: 'h23',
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
 * The hour it is in Rome at a moment.
 *
 * @param moment - the moment, from {@link CLOCK}.
 * @returns the hour, from 0 to 23.
 */
export function romeHourOf(moment: Date): number {
  return Number(ROME_HOUR.format(moment));
}

/**
 * Whether a text is a day.
 *
 * @param text - the text, such as a part of the page's address, which anybody can write.
 * @returns whether it is a day that exists, written as `YYYY-MM-DD`.
 */
export function isDay(text: string): boolean {
  const noon = new Date(`${text}T12:00:00Z`);
  // A day that does not exist, such as 2026-02-30, rolls over into the next month in some browsers: the round trip
  // catches it, and anything not written as YYYY-MM-DD.
  return !Number.isNaN(noon.getTime()) && noon.toISOString().slice(0, 10) === text;
}

/**
 * Counts days on the calendar.
 *
 * @param day - the day to start from, as `YYYY-MM-DD`.
 * @param days - how many days later; before it when negative.
 * @returns the day, as `YYYY-MM-DD`.
 */
export function addDays(day: string, days: number): string {
  const noon = noonOf(day);
  noon.setUTCDate(noon.getUTCDate() + days);
  return noon.toISOString().slice(0, 10);
}

/**
 * The Monday of the week a day is in: the menu's weeks go from Monday to Sunday (ADR 0014).
 *
 * @param day - the day, as `YYYY-MM-DD`.
 * @returns the Monday, as `YYYY-MM-DD`: the day itself, when it is one.
 */
export function mondayOf(day: string): string {
  // Sunday is 0 for JavaScript, and the last day of its week here.
  return addDays(day, -((noonOf(day).getUTCDay() + 6) % CONSTANTS.WEEK_DAYS));
}

/**
 * How the pages write a day.
 *
 * @param day - the day, as `YYYY-MM-DD`.
 * @returns the weekday, the day of the month and the month, in Italian: `lunedì 14 dicembre`.
 * @throws Error when `day` is not a day that exists, written as `YYYY-MM-DD`.
 */
export function dayLabelOf(day: string): string {
  return DAY_LABEL.format(noonOf(day));
}

/**
 * How the pages write a day in a few letters.
 *
 * @param day - the day, as `YYYY-MM-DD`.
 * @returns the weekday and the day of the month: `Lun 14`.
 */
export function shortDayLabelOf(day: string): string {
  const label = SHORT_DAY.format(noonOf(day));
  return `${label.charAt(0).toUpperCase()}${label.slice(1)}`;
}

/**
 * How the pages write a day of the seven from yesterday: the weekday is enough to tell them apart.
 *
 * @param day - the day, as `YYYY-MM-DD`.
 * @param today - today, in Rome.
 * @returns `ieri`, `oggi`, `domani` or the weekday: `mercoledì`.
 */
export function nearDayLabelOf(day: string, today: string): string {
  if (day === today) return 'oggi';
  if (day === addDays(today, -1)) return 'ieri';
  return day === addDays(today, 1) ? 'domani' : WEEKDAY.format(noonOf(day));
}

/**
 * How the pages write a day a recipe was made.
 *
 * @param day - the day, as `YYYY-MM-DD`: today, or one before it.
 * @param today - today, in Rome.
 * @returns `oggi`, `ieri` or the day, with its year when it is not this one: `domenica 20 dicembre`.
 */
export function pastDayLabelOf(day: string, today: string): string {
  if (day === today) return 'oggi';
  if (day === addDays(today, -1)) return 'ieri';
  const year = day.slice(0, 4);
  return today.startsWith(year) ? dayLabelOf(day) : `${dayLabelOf(day)} ${year}`;
}

/**
 * How the pages write a week.
 *
 * @param monday - its first day, as `YYYY-MM-DD`.
 * @returns its days, from the first to the last: `28 dicembre – 3 gennaio`, `4–10 gennaio`.
 */
export function weekLabelOf(monday: string): string {
  const sunday = addDays(monday, CONSTANTS.WEEK_DAYS - 1);
  const [from, to] = [monday, sunday].map(day => DAY_AND_MONTH.format(noonOf(day))) as [string, string];
  // By hand: formatRange writes `04–10 gennaio`, and the years too for a week across two of them.
  return monday.slice(0, 7) === sunday.slice(0, 7) ? `${parseInt(from)}–${to}` : `${from} – ${to}`;
}

/**
 * The moment that stands for a day: noon UTC, which is the same day in every time zone.
 *
 * @param day - the day, as `YYYY-MM-DD`.
 * @returns the moment.
 * @throws Error when it is not a day that exists, written as `YYYY-MM-DD`.
 */
function noonOf(day: string): Date {
  if (!isDay(day)) throw new Error(`Not a day written as YYYY-MM-DD: '${day}'.`);
  return new Date(`${day}T12:00:00Z`);
}
