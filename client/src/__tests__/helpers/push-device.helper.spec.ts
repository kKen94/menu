import { describe, expect, it } from 'vitest';
import { isSubscribedTo, pushDeviceOf } from '@helpers';
import { PUBLIC_KEY } from '../mocks/push.mock';
import { subscriptionWith } from '../support/fake-push';

describe('Given what the browser gives once it receives the notifications', () => {
  it('Then the api gets where to send them, the keys to write them with, and where the app is', () => {
    expect.assertions(1);

    expect(pushDeviceOf(subscriptionWith(), 'https://menu.example.com')).toEqual({
      endpoint: 'https://push.example.com/device',
      p256dh: 'the key',
      auth: 'the secret',
      origin: 'https://menu.example.com',
    });
  });

  it('Then one without keys is left for the api to refuse', () => {
    expect.assertions(1);
    const subscription = { ...subscriptionWith(), toJSON: (): PushSubscriptionJSON => ({}) };

    expect(pushDeviceOf(subscription, 'https://menu.example.com')).toMatchObject({ p256dh: '', auth: '' });
  });

  it.each([
    ['the api’s key', [0xfb, 0xff, 0x01], true],
    ['another key', [0xfb, 0xff, 0x02], false],
    ['no key', null, false],
  ])('Then one made with %s is for its notifications, or not', (_case, bytes, isOurs) => {
    expect.assertions(1);

    expect(isSubscribedTo(subscriptionWith(bytes), PUBLIC_KEY)).toBe(isOurs);
  });
});
