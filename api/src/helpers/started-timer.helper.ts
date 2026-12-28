import type { NewAlarm, TimerStartedEvent } from '@models';

/**
 * Says that a timer has started, to whoever shows it while it runs.
 *
 * @param id - the timer's id.
 * @param alarm - its alarm, as the page asks for it.
 * @param now - when it was set.
 * @returns what Home Assistant is told.
 */
export function startedTimerOf(
  id: string,
  { seconds, title, body, path, runningTitle = title, runningBody = body }: NewAlarm,
  now: Date,
): TimerStartedEvent {
  const startedAt = Math.floor(now.getTime() / 1000);
  return {
    event: 'timer_started',
    id,
    title: runningTitle,
    body: runningBody,
    path,
    startedAt,
    endsAt: startedAt + seconds,
  };
}
