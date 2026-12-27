import type { PushDevice } from '@models';

/**
 * Describes this phone, or computer, to the api.
 *
 * @param subscription - what its browser gave.
 * @param origin - where the app is.
 * @returns the device.
 */
export function pushDeviceOf(subscription: PushSubscription, origin: string): PushDevice {
  const { keys } = subscription.toJSON();
  return { endpoint: subscription.endpoint, p256dh: keys?.['p256dh'] ?? '', auth: keys?.['auth'] ?? '', origin };
}

/**
 * Whether a subscription is for the notifications of this api: a device takes those signed with one key alone.
 *
 * @param subscription - what the browser has.
 * @param publicKey - the api's key, in base64url.
 * @returns whether it was made with that key.
 */
export function isSubscribedTo({ options }: PushSubscription, publicKey: string): boolean {
  const bytes = new Uint8Array(options.applicationServerKey ?? new ArrayBuffer());
  const key = btoa(String.fromCharCode(...bytes));
  return key.replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '') === publicKey;
}
