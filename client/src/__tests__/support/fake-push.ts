import { SwPush } from '@angular/service-worker';
import { BehaviorSubject } from 'rxjs';
import { type Mock, vi } from 'vitest';

/** The api's key, in base64url: the same bytes as `KEY_BYTES`. */
export const PUBLIC_KEY = '-_8B';
const KEY_BYTES = [0xfb, 0xff, 0x01];

/** The browser's side of the notifications, which jsdom does not have. */
export interface FakePush {
  /** What stands for Angular's service, for the providers of a spec. */
  provider: { provide: typeof SwPush; useValue: Partial<SwPush> };
  /** The browser's question to the person. */
  ask: Mock<() => Promise<NotificationPermission>>;
  /** Has the browser receive the notifications. */
  subscribe: Mock<(options: { serverPublicKey: string }) => Promise<PushSubscription>>;
  /** Has it stop receiving them. */
  unsubscribe: Mock<() => Promise<void>>;
}

/**
 * Makes what a browser gives once it receives the notifications.
 *
 * @param bytes - the key they are signed with.
 * @returns the subscription.
 */
export function subscriptionWith(bytes: readonly number[] | null = KEY_BYTES): PushSubscription {
  const endpoint = 'https://push.example.com/device';
  return {
    endpoint,
    expirationTime: null,
    options: { applicationServerKey: bytes && new Uint8Array(bytes).buffer, userVisibleOnly: true },
    getKey: () => null,
    toJSON: () => ({ endpoint, keys: { p256dh: 'the key', auth: 'the secret' } }),
    unsubscribe: () => Promise.resolve(true),
  };
}

/**
 * Gives the page a browser that can show notifications. The spec takes it away with `vi.unstubAllGlobals()`.
 *
 * @param permission - what the person has said of them so far.
 * @param current - what the browser gave another time; nothing when it never did.
 * @returns the browser's side of them.
 */
export function useFakePush(permission: NotificationPermission, current: PushSubscription | null = null): FakePush {
  const ask = vi.fn(() => Promise.resolve<NotificationPermission>('granted'));
  const subscribe = vi.fn(() => Promise.resolve(subscriptionWith()));
  const unsubscribe = vi.fn(() => Promise.resolve());
  vi.stubGlobal('Notification', { permission, requestPermission: ask });
  vi.stubGlobal('PushManager', class {});
  const subscription = new BehaviorSubject(current).asObservable();
  const useValue: Partial<SwPush> = { isEnabled: true, subscription, requestSubscription: subscribe, unsubscribe };
  return { provider: { provide: SwPush, useValue }, ask, subscribe, unsubscribe };
}
