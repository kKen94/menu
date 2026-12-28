import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HomeIntegration } from '@integrations';
import { type FakeHome, startFakeHome } from '../support/fake-home.ts';
import { closeServer } from '../support/loopback-server.ts';
import { TIMER_ID } from '../support/sample-alarm.ts';

// Against a Home Assistant of its own, on this machine: what matters here is what leaves the api, and what it says when
// something goes wrong, since the address of a webhook is a secret.
describe('Given Home Assistant', () => {
  const EVENT = { event: 'timer_cancelled', id: TIMER_ID } as const;
  let home: FakeHome;

  beforeEach(async () => {
    home = await startFakeHome();
  });

  afterEach(async () => {
    await closeServer(home.server);
  });

  describe('When it is told something', () => {
    it('Then its webhook gets it in JSON, with the receipt to send back', async () => {
      expect.assertions(3);

      await expect(new HomeIntegration().send(home.webhook, EVENT, 'a-receipt')).resolves.toBeUndefined();

      expect(home.heard).toStrictEqual([{ ...EVENT, receipt: 'a-receipt' }]);
      expect(home.contentTypes).toStrictEqual(['application/json']);
    });

    it('Then a refusal is an error that says which, without the name in the address', async () => {
      expect.assertions(1);
      home.answer = { status: 405 };

      await expect(new HomeIntegration().send(home.webhook, EVENT, 'a-receipt')).rejects.toThrow(
        /^127\.0\.0\.1:\d+ answered 405$/,
      );
    });

    it('Then it never follows it to another address', async () => {
      expect.assertions(2);
      home.answer = { status: 307, headers: { Location: '/api/webhook/elsewhere' } };

      await expect(new HomeIntegration().send(home.webhook, EVENT, 'a-receipt')).rejects.toThrow('fetch failed');
      expect(home.heard).toHaveLength(1);
    });
  });

  describe('When it never answers', () => {
    it('Then the api gives up after five seconds', async () => {
      expect.assertions(2);
      const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(AbortSignal.abort(new Error('too long')));

      await expect(new HomeIntegration().send(home.webhook, EVENT, 'a-receipt')).rejects.toThrow('too long');
      expect(timeout).toHaveBeenCalledExactlyOnceWith(5_000);
    });
  });
});
