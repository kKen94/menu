import { CONSTANTS } from '@constants';

/**
 * The address that has an iPhone start one of its own timers: it opens the shortcut, and gives it the seconds in words.
 *
 * @param seconds - how long the timer lasts.
 * @returns the address.
 */
export function phoneTimerLinkOf(seconds: number): string {
  const { SHORTCUT } = CONSTANTS.PHONE_TIMER;
  // Not with URLSearchParams, which writes a space as «+»: Shortcuts reads it as a plus, and finds no such shortcut.
  const text = encodeURIComponent(`${SHORTCUT}: ${seconds} secondi`);
  return `shortcuts://run-shortcut?name=${encodeURIComponent(SHORTCUT)}&input=text&text=${text}`;
}
