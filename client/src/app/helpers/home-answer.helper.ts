import { CONSTANTS } from '@constants';
import type { HomeAnswer } from '@models';

/**
 * Reads what Home Assistant made of the last timer from what the browser kept, which another hand may have written.
 *
 * @param saved - the text the browser kept; null when there is none.
 * @returns what it made of it; until it says something, as if it were not there.
 */
export function homeAnswerOf(saved: string | null): HomeAnswer {
  return CONSTANTS.HOME_ANSWERS.find(answer => answer === saved) ?? 'not_connected';
}
