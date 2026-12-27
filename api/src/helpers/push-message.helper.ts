import { CONSTANTS } from '@constants';
import type { PushNotification } from '@models';

/**
 * Writes a notification the way the browsers read it, which is two ways in one: Safari shows it by itself and opens the
 * page (Declarative Web Push); in the others Angular's service worker does it, and finds in `data` what a press does.
 *
 * It says `silent: false` and no more, since a sound cannot be chosen: without it, Safari on a Mac makes none.
 *
 * @param notification - what it says.
 * @param origin - where the app is for the device.
 * @returns the message, in JSON.
 */
export function pushMessageOf({ title, body, path }: PushNotification, origin: string): string {
  const url = new URL(path, origin).href;
  return JSON.stringify({
    web_push: CONSTANTS.PUSH.DECLARATIVE,
    notification: {
      title,
      body,
      navigate: url,
      silent: false,
      data: { onActionClick: { default: { operation: 'navigateLastFocusedOrOpen', url } } },
    },
  });
}
