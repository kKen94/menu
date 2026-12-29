import { CONSTANTS } from '@constants';
import type { Timer, TimerLine } from '@models';
import { minutesLabelOf } from './times.helper';

/**
 * How long a timer still has.
 *
 * @param timer - the timer.
 * @param now - the time, in milliseconds since 1970.
 * @returns the milliseconds left; none, or less, once it has ended.
 */
export function timeLeftOf({ endsAt, pausedAt }: Timer, now: number): number {
  return endsAt - (pausedAt ?? now);
}

/**
 * Whether a timer is to be heard here: from when it ends, for some minutes.
 *
 * @param timer - the timer.
 * @param now - the time, in milliseconds since 1970.
 * @returns whether it rings; not one that the iPhone rings for.
 */
export function isRinging(timer: Timer, now: number): boolean {
  const left = timeLeftOf(timer, now);
  return !timer.onPhone && left <= 0 && left > -CONSTANTS.TIMER.RINGING_MS;
}

/**
 * Whether a timer is still to be heard here: it goes on, or it has ended and rings.
 *
 * @param timer - the timer.
 * @param now - the time, in milliseconds since 1970.
 * @returns whether it is; one that is paused is not, until it goes on, nor is one that the iPhone rings for.
 */
export function isToBeHeard(timer: Timer, now: number): boolean {
  return !timer.onPhone && timer.pausedAt === null && timeLeftOf(timer, now) > -CONSTANTS.TIMER.RINGING_MS;
}

/**
 * Says how a timer is, in words.
 *
 * @param timer - the timer.
 * @param now - the time, in milliseconds since 1970.
 * @returns the timer as the app shows it.
 */
export function timerLineOf(timer: Timer, now: number): TimerLine {
  const { id, recipeId, recipeTitle, step, pausedAt, onPhone } = timer;
  const left = timeLeftOf(timer, now);
  const going = pausedAt === null ? 'running' : 'paused';
  return {
    id,
    recipeId,
    step,
    label: `${timer.label} · ${recipeTitle}`,
    left: left > 0 ? countdownLabelOf(left) : endedLabelOf(-left),
    state: left > 0 ? going : 'ended',
    onPhone,
  };
}

/**
 * Names a timer after its step.
 *
 * @param text - what the step says.
 * @returns its first sentence, cut at a word when it is long. One of a word or two, such as «Fuoco medio.», says how and
 *   not what: then the next one.
 */
export function stepLabelOf(text: string): string {
  const [sentence = ''] = text.replace(/^\S+(?: \S+)?[.!]\s+(?=\S)/, '').split(/(?<=[.!?])\s|\n/);
  const plain = sentence.trim().replace(/[.,;:]+$/, '');
  if (plain.length <= CONSTANTS.TIMER.LABEL_LENGTH) return plain;
  return `${plain.slice(0, CONSTANTS.TIMER.LABEL_LENGTH).replace(/[\s,;:]+\S*$/, '')}…`;
}

/**
 * Keeps the timers somebody can still be waiting for.
 *
 * @param timers - the timers.
 * @param now - the time, in milliseconds since 1970.
 * @returns them, without the ones that ended, or were paused, many hours ago.
 */
export function recentTimersOf(timers: readonly Timer[], now: number): readonly Timer[] {
  const oldest = now - CONSTANTS.TIMER.KEPT_HOURS * 3_600_000;
  return timers.filter(({ endsAt, pausedAt }) => (pausedAt ?? endsAt) > oldest);
}

/**
 * Reads the timers from what the browser kept, which an older release or another hand may have written.
 *
 * @param saved - the text the browser kept; null when there is none.
 * @returns the timers, without what is not written as the app writes it.
 */
export function timersOf(saved: string | null): readonly Timer[] {
  try {
    const parsed: unknown = JSON.parse(saved ?? '[]');
    if (!Array.isArray(parsed)) return [];
    // The releases before the timers of the iPhone did not say who rings: it was the app.
    return parsed.filter(isTimer).map(timer => ({ ...timer, onPhone: timer.onPhone ?? false }));
  } catch {
    return [];
  }
}

/**
 * @param value - what the browser kept of a timer.
 * @returns whether it has the fields the app writes, each of its own type; an older release did not write who rings.
 */
function isTimer(value: unknown): value is Omit<Timer, 'onPhone'> & Partial<Timer> {
  if (typeof value !== 'object' || value === null) return false;
  const { id, recipeId, recipeTitle, step, label, endsAt, pausedAt, onPhone } = value as Record<string, unknown>;
  return (
    [id, recipeId, recipeTitle, label].every(text => typeof text === 'string') &&
    [step, endsAt, pausedAt ?? 0].every(number => typeof number === 'number') &&
    pausedAt !== undefined &&
    typeof (onPhone ?? false) === 'boolean'
  );
}

/**
 * @param milliseconds - how long a timer still has.
 * @returns the time as a clock shows it: `0:07`, `12:30`, `1:05:00`.
 */
function countdownLabelOf(milliseconds: number): string {
  const seconds = Math.ceil(milliseconds / 1000);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const parts = hours > 0 ? [hours, minutes, seconds % 60] : [minutes, seconds % 60];
  return parts.map((part, index) => (index === 0 ? String(part) : String(part).padStart(2, '0'))).join(':');
}

/**
 * @param milliseconds - how long ago a timer ended.
 * @returns that it did, and how long ago once a minute has gone.
 */
function endedLabelOf(milliseconds: number): string {
  const minutes = Math.floor(milliseconds / 60_000);
  return minutes === 0 ? 'Finito' : `Finito da ${minutesLabelOf(minutes)}`;
}
