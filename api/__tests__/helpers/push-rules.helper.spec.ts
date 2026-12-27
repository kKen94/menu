import { describe, expect, it } from 'vitest';
import { pushDeviceProblems } from '@helpers';
import { sampleBrowser } from '../support/sample-push.ts';

describe('Given the rules on a device that wants the notifications', () => {
  const { device } = sampleBrowser();

  describe('When it follows them', () => {
    it.each([
      ['Apple’s', 'https://web.push.apple.com/QOw1Tq'],
      ['Google’s', 'https://fcm.googleapis.com/fcm/send/dQw4:APA91b'],
      ['Mozilla’s', 'https://updates.push.services.mozilla.com/wpush/v2/gAAAA'],
      ['Microsoft’s', 'https://wns2-par02p.notify.windows.com/w/?token=BQYAAAB'],
    ])('Then an address on %s push service passes', (_whose, endpoint) => {
      expect.assertions(1);

      expect(pushDeviceProblems({ ...device, endpoint })).toEqual([]);
    });

    it('Then an app on a developer’s machine passes', () => {
      expect.assertions(1);

      expect(pushDeviceProblems({ ...device, origin: 'http://localhost:4200' })).toEqual([]);
    });
  });

  describe('When its address is not on a push service', () => {
    it.each([
      ['another site', 'https://example.com/push'],
      ['a site whose name ends like one', 'https://evilpush.apple.com.example.com/x'],
      ['a site whose name only ends in the same letters', 'https://notpush.apple.com/x'],
      ['a machine of the server’s own network', 'https://192.168.1.10/admin'],
      ['the server itself', 'http://localhost:3000/api/shopping/taken'],
      ['a service without encryption', 'http://web.push.apple.com/QOw1Tq'],
      ['a service on another port', 'https://web.push.apple.com:8443/QOw1Tq'],
      ['a service named in the user’s part', 'https://web.push.apple.com@example.com/x'],
      ['what is not an address', 'web.push.apple.com'],
      ['nothing', ''],
    ])('Then %s is refused, so the api never writes there', (_case, endpoint) => {
      expect.assertions(1);

      expect(pushDeviceProblems({ ...device, endpoint })).toEqual([
        { field: 'endpoint', problem: 'is not the address of a push service' },
      ]);
    });
  });

  describe('When something else is wrong', () => {
    const NOT_A_POINT = { field: 'p256dh', problem: 'is not a key of 65 bytes in base64url' };
    const NOT_A_SECRET = { field: 'auth', problem: 'is not a key of 16 bytes in base64url' };
    const NOT_AN_ORIGIN = { field: 'origin', problem: 'is not the origin of a site, such as https://a.site' };

    it.each([
      ['a key that is too short', { p256dh: 'BCVxsr7N' }, [NOT_A_POINT]],
      ['a key in plain base64', { p256dh: `${'+'.repeat(86)}A` }, [NOT_A_POINT]],
      ['no key', { p256dh: '', auth: '' }, [NOT_A_POINT, NOT_A_SECRET]],
      ['a secret that is too long', { auth: 'A'.repeat(24) }, [NOT_A_SECRET]],
      ['an origin with a path', { origin: 'https://menu.test/' }, [NOT_AN_ORIGIN]],
      ['an origin that is not a site’s', { origin: 'null' }, [NOT_AN_ORIGIN]],
      ['an origin with no host', { origin: 'https://' }, [NOT_AN_ORIGIN]],
    ])('Then %s is a problem', (_case, changes, problems) => {
      expect.assertions(1);

      expect(pushDeviceProblems({ ...device, ...changes })).toEqual(problems);
    });
  });
});
