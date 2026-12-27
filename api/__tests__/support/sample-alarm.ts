import type { Alarm, NewAlarm } from '@models';

/** The id of the timer of a spec that needs one. */
export const TIMER_ID = '3f2b8c1e-5a47-4c0b-9d7e-2f6a1b0c9d8e';

/**
 * @param changes - the fields that matter to the spec.
 * @returns the alarm of a timer of ten minutes, as the page asks for it.
 */
export function sampleNewAlarm(changes: Partial<NewAlarm> = {}): NewAlarm {
  return { seconds: 600, title: 'Timer: Soup', body: 'Let it simmer', path: '/ricette/soup', ...changes };
}

/**
 * @param changes - the fields that matter to the spec.
 * @returns an alarm that rings at noon of Sunday 27 December 2026, in UTC.
 */
export function sampleAlarm(changes: Partial<Alarm> = {}): Alarm {
  return {
    id: TIMER_ID,
    title: 'Timer: Soup',
    body: 'Let it simmer',
    path: '/ricette/soup',
    ringsAt: new Date('2026-12-27T12:00:00Z'),
    ...changes,
  };
}
