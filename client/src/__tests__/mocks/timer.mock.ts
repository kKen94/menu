import type { Timer, TimerLine } from '@models';
import { NOON } from './day.mock';

/** The timer of the first step of the sample recipe, eight minutes, started at noon. */
export const SAMPLE_TIMER: Timer = {
  id: '0b5a6f0e-6d0e-4c55-9d3c-0e6f2a7f4b11',
  recipeId: 'lemon-pasta',
  recipeTitle: 'Lemon pasta',
  step: 1,
  label: 'Boil the pasta',
  endsAt: NOON + 480_000,
  pausedAt: null,
  onPhone: false,
};

/** The same timer, stopped as soon as it had started. */
export const PAUSED_TIMER: Timer = { ...SAMPLE_TIMER, pausedAt: NOON };

/** The same timer, which the iPhone has too, and rings for. */
export const TIMER_ON_PHONE: Timer = { ...SAMPLE_TIMER, onPhone: true };

/** The one of the next step, which ended two minutes before noon. */
export const ENDED_TIMER: Timer = {
  ...SAMPLE_TIMER,
  id: 'ended',
  step: 2,
  label: 'Melt the butter',
  endsAt: NOON - 120_000,
};

/** What the dock calls the sample timer. */
export const TIMER_NAME = 'Boil the pasta · Lemon pasta';

/** A timer in the line of its step, a second after it started. */
export const TIMER_LINE: TimerLine = {
  id: '1',
  recipeId: 'lemon-pasta',
  step: 1,
  label: 'Boil the pasta',
  left: '7:59',
  state: 'running',
  onPhone: false,
};

/** How many notes the sound of a timer has, each time it plays. */
export const CHIME_NOTES = 3;
