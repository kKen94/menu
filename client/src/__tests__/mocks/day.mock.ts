// The days and the moments of the samples, in Rome.

/** The first day of the sample week, a Monday. */
export const MONDAY = '2026-12-28';

/** Nine in the morning of that Monday. */
export const MONDAY_MORNING = new Date('2026-12-28T08:00:00Z');

/** The day before that week. */
export const SUNDAY = '2026-12-27';

/** Eight in the evening of that Sunday. */
export const SUNDAY_EVENING = new Date('2026-12-27T19:00:00Z');

/** Noon on 14 December 2026, when the sample timer starts, in milliseconds since 1970. */
export const NOON = Date.parse('2026-12-14T11:00:00Z');

/** A minute, in milliseconds. */
export const MINUTE = 60_000;
