import { CONSTANTS } from '@constants';
import type { Alarm, AlarmChange, Timer } from '@models';
import { timeLeftOf } from './timers.helper';

/**
 * Finds what the api does not know yet of the timers: it rings for each one that is running, and for no other.
 *
 * @param timers - the timers.
 * @param known - when each alarm of the api rings, by the timer's id, in milliseconds since 1970.
 * @param now - the time, in milliseconds since 1970.
 * @returns the first thing to tell it; nothing when it knows everything.
 */
export function alarmChangeOf(
  timers: readonly Timer[],
  known: Readonly<Record<string, number>>,
  now: number,
): AlarmChange | undefined {
  const running = timers.filter(timer => timer.pausedAt === null && timer.endsAt > now);
  const timer = running.find(({ id, endsAt }) => known[id] !== endsAt);
  if (timer) return { id: timer.id, timer };
  const [id] = Object.keys(stillToRingOf(known, now)).filter(each => !running.some(({ id }) => id === each));
  return id === undefined ? undefined : { id };
}

/**
 * Leaves out the alarms that have rung: the api has forgotten them by itself.
 *
 * @param known - when each alarm rings, by the timer's id, in milliseconds since 1970.
 * @param now - the time, in milliseconds since 1970.
 * @returns the others.
 */
export function stillToRingOf(known: Readonly<Record<string, number>>, now: number): Readonly<Record<string, number>> {
  return Object.fromEntries(Object.entries(known).filter(([, ringsAt]) => ringsAt > now));
}

/**
 * Writes the alarm of a timer.
 *
 * @param timer - the timer, which is running.
 * @param now - the time, in milliseconds since 1970.
 * @returns when it rings, what its notification says, and the page it opens: the steps of the recipe.
 */
export function alarmOf(timer: Timer, now: number): Alarm {
  const { recipeId, recipeTitle, step, label } = timer;
  return {
    seconds: Math.max(Math.round(timeLeftOf(timer, now) / 1000), 1),
    title: CONSTANTS.ALARM.TITLE,
    body: `${recipeTitle}, passo ${step}: ${label}`.slice(0, CONSTANTS.ALARM.BODY_LENGTH),
    path: `/ricette/${recipeId}?vista=passi`,
  };
}

/**
 * Reads when the alarms of the api ring from what the browser kept, which another hand may have written.
 *
 * @param saved - the text the browser kept; null when there is none.
 * @returns when each rings, by the timer's id, without what is not written as the app writes it.
 */
export function knownAlarmsOf(saved: string | null): Readonly<Record<string, number>> {
  try {
    const parsed: unknown = JSON.parse(saved ?? '{}');
    if (typeof parsed !== 'object' || parsed === null) return {};
    return Object.fromEntries(
      Object.entries(parsed).filter((entry): entry is [string, number] => typeof entry[1] === 'number'),
    );
  } catch {
    return {};
  }
}
