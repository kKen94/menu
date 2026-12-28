import type { Alarm, NewAlarm } from '@models';
import { TIMER_ID } from '../mocks/alarm.mock.ts';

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
