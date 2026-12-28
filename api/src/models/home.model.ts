import type { CONSTANTS } from '@constants';
import type { PushNotification } from './push.model.ts';

/** What Home Assistant makes of a timer. */
export type HomeAnswer = (typeof CONSTANTS.HOME.ANSWERS)[number];

/** It is told nothing but to answer, when it is connected. */
interface ConnectedEvent {
  event: 'connected';
}

/** A timer runs from now on: it has started, or goes on with another time to go. */
export interface TimerStartedEvent extends PushNotification {
  event: 'timer_started';
  /** The timer's id: what comes later of the same timer has it too. */
  id: string;
  /** When it was set, in seconds since 1970, as its notifications want a time. */
  startedAt: number;
  /** When it ends, in seconds since 1970. */
  endsAt: number;
}

/** The time of a timer has come. */
interface TimerEndedEvent extends PushNotification {
  event: 'timer_ended';
  id: string;
}

/** A timer does not run any more, and will not ring: it was stopped, or paused. */
interface TimerCancelledEvent {
  event: 'timer_cancelled';
  id: string;
}

/** What Home Assistant is told, in the body of a request to its webhook. */
export type HomeEvent = ConnectedEvent | TimerStartedEvent | TimerEndedEvent | TimerCancelledEvent;
