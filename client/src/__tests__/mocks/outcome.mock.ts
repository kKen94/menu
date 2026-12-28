import type { Outcome } from '@models';
import { MONDAY, SUNDAY } from './day.mock';

// How a recipe turned out, on some of the days it was made.

export const GOOD: Outcome = { day: SUNDAY, rating: 'good' };

/** On the Monday and on the Tuesday of the sample week, with something to remember. */
export const LESS_SALT_ON_MONDAY = { day: MONDAY, rating: 'ok', note: 'Less salt' } as const;
export const LESS_SALT_ON_TUESDAY: Outcome = { day: '2026-12-29', rating: 'good', note: 'Less salt' };

/** Every time it was made, the last day first. */
export const HISTORY: Outcome[] = [
  { day: '2026-12-26', rating: 'ok', note: 'Less salt' },
  { day: '2026-11-08', rating: 'redo' },
];
