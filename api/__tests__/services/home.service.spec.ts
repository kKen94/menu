import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { logger } from '@helpers';
import { homeIntegration } from '@integrations';
import { homeRepository } from '@repositories';
import { HomeService } from '@services';
import { TIMER_ID } from '../support/sample-alarm.ts';

// The repository and the integration are replaced here, at the service's edges: each has a spec of its own. What Home
// Assistant does after its answer is the test's, and so is the time.
describe('Given the service of Home Assistant', () => {
  const WEBHOOK = 'http://home.test/api/webhook/a-secret-name';
  const EVENT = { event: 'timer_cancelled', id: TIMER_ID } as const;
  let service: HomeService;

  beforeEach(() => {
    vi.useFakeTimers();
    service = new HomeService();
    vi.spyOn(homeRepository, 'webhook').mockResolvedValue(WEBHOOK);
    vi.spyOn(homeRepository, 'putWebhook').mockResolvedValue();
    vi.spyOn(homeRepository, 'removeWebhook').mockResolvedValue();
    vi.spyOn(homeIntegration, 'send').mockResolvedValue();
    vi.spyOn(logger, 'warn');
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  /**
   * Has Home Assistant send its receipts back.
   *
   * @param seconds - how long after the request each comes.
   */
  function sendReceiptsAfter(seconds: number): void {
    vi.mocked(homeIntegration.send).mockImplementation(async (_webhook, _event, receipt) => {
      setTimeout(() => service.receive(receipt), seconds * 1000);
      return Promise.resolve();
    });
  }

  /**
   * Waits for something as long as it takes, on the test's clock.
   *
   * @param work - what to wait for.
   * @returns what came of it, and after how many seconds.
   */
  async function timed<T>(work: Promise<T>): Promise<{ result: T; seconds: number }> {
    const start = Date.now();
    let end = start;
    const done = work.finally(() => (end = Date.now()));
    const [outcome] = await Promise.allSettled([done, vi.advanceTimersByTimeAsync(60_000)]);
    if (outcome.status === 'rejected') throw outcome.reason;
    return { result: outcome.value, seconds: (end - start) / 1000 };
  }

  describe('When it is told of a timer', () => {
    it('Then it has it once its receipt comes back', async () => {
      expect.assertions(3);
      sendReceiptsAfter(2);

      await expect(timed(service.tell(EVENT))).resolves.toStrictEqual({ result: 'taken', seconds: 2 });
      expect(homeIntegration.send).toHaveBeenCalledExactlyOnceWith(
        WEBHOOK,
        EVENT,
        expect.stringMatching(/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/),
      );
      expect(logger.warn).not.toHaveBeenCalled();
    });

    it('Then the receipt can come before the answer to the request, and nothing is waited for after it', async () => {
      expect.assertions(2);
      vi.mocked(homeIntegration.send).mockImplementation(async (_webhook, _event, receipt) => {
        service.receive(receipt);
        return new Promise(resolve => setTimeout(resolve, 1_000));
      });

      const telling = service.tell(EVENT);
      await vi.advanceTimersByTimeAsync(1_000);

      await expect(telling).resolves.toBe('taken');
      expect(vi.getTimerCount()).toBe(0);
    });

    it('Then two receipts on their way at once are each for its own event', async () => {
      expect.assertions(1);
      const receipts: string[] = [];
      vi.mocked(homeIntegration.send).mockImplementation(async (_webhook, _event, receipt) => {
        receipts.push(receipt);
        return Promise.resolve();
      });

      const telling = Promise.all([service.tell(EVENT), service.tell({ event: 'timer_cancelled', id: 'another' })]);
      await vi.advanceTimersByTimeAsync(0);
      service.receive(String(receipts[1]));
      await vi.advanceTimersByTimeAsync(5_000);

      await expect(telling).resolves.toStrictEqual(['no_answer', 'taken']);
    });

    it('Then with no receipt in five seconds it does not have it, and the log says what to look at', async () => {
      expect.assertions(2);

      await expect(timed(service.tell(EVENT))).resolves.toStrictEqual({ result: 'no_answer', seconds: 5 });
      expect(logger.warn).toHaveBeenCalledExactlyOnceWith(
        'Home Assistant sent no receipt for timer_cancelled: is its automation on, and can it reach this api?',
      );
    });

    it('Then when it cannot be reached there is nothing to wait for, and the log says why, without its address', async () => {
      expect.assertions(3);
      vi.mocked(homeIntegration.send).mockRejectedValue(
        new TypeError('fetch failed', { cause: 'connect ECONNREFUSED 192.0.2.1:8123' }),
      );

      await expect(timed(service.tell(EVENT))).resolves.toStrictEqual({ result: 'no_answer', seconds: 0 });
      expect(logger.warn).toHaveBeenCalledExactlyOnceWith('Home Assistant could not be told of timer_cancelled', {
        reason: 'TypeError: fetch failed',
        cause: 'connect ECONNREFUSED 192.0.2.1:8123',
      });
      expect(JSON.stringify(vi.mocked(logger.warn).mock.calls)).not.toContain('a-secret-name');
    });

    it('Then when it is not connected nobody is told', async () => {
      expect.assertions(2);
      vi.mocked(homeRepository.webhook).mockResolvedValue(undefined);

      await expect(service.tell(EVENT)).resolves.toBe('not_connected');
      expect(homeIntegration.send).not.toHaveBeenCalled();
    });
  });

  describe('When a receipt comes', () => {
    it('Then one that nothing waits for is a 404: it was never sent, or it comes too late', async () => {
      expect.assertions(3);
      const notFound = { statusCode: 404 };
      sendReceiptsAfter(1);
      await timed(service.tell(EVENT));
      const [, , receipt] = vi.mocked(homeIntegration.send).mock.lastCall ?? [];

      expect(receipt).toBeTypeOf('string');
      expect(() => service.receive(String(receipt))).toThrow(expect.objectContaining(notFound));
      expect(() => service.receive('3f2b8c1e-5a47-4c0b-9d7e-2f6a1b0c9d8e')).toThrow(expect.objectContaining(notFound));
    });
  });

  describe('When it is connected', () => {
    it('Then its address is kept once it has answered from there', async () => {
      expect.assertions(4);
      sendReceiptsAfter(3);

      const connecting = service.connect(WEBHOOK);
      await vi.advanceTimersByTimeAsync(2_999);

      expect(homeRepository.putWebhook).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(1);

      await expect(connecting).resolves.toBeUndefined();
      expect(homeIntegration.send).toHaveBeenCalledExactlyOnceWith(WEBHOOK, { event: 'connected' }, expect.any(String));
      expect(homeRepository.putWebhook).toHaveBeenCalledExactlyOnceWith(WEBHOOK);
    });

    it('Then an address nobody answers from is a 400, and is not kept', async () => {
      expect.assertions(2);

      await expect(timed(service.connect(WEBHOOK))).rejects.toMatchObject({
        statusCode: 400,
        message: 'webhook got no receipt from Home Assistant in 5 seconds',
      });
      expect(homeRepository.putWebhook).not.toHaveBeenCalled();
    });

    it('Then an address that is not a webhook’s is a 400, and nobody writes there', async () => {
      expect.assertions(2);

      await expect(service.connect('http://home.test/api/services')).rejects.toMatchObject({
        statusCode: 400,
        message: expect.stringMatching(/^webhook is not the address of a webhook of Home Assistant, such as http:/),
      });
      expect(homeIntegration.send).not.toHaveBeenCalled();
    });

    it.each([
      ['there', WEBHOOK, true],
      ['not there', undefined, false],
    ])('Then with an address that is %s it says so', async (_case, webhook, connected) => {
      expect.assertions(1);
      vi.mocked(homeRepository.webhook).mockResolvedValue(webhook);

      await expect(service.isConnected()).resolves.toBe(connected);
    });
  });

  describe('When it is disconnected', () => {
    it('Then its address is forgotten, without a word to it', async () => {
      expect.assertions(2);

      await service.disconnect();

      expect(homeRepository.removeWebhook).toHaveBeenCalledOnce();
      expect(homeIntegration.send).not.toHaveBeenCalled();
    });
  });
});
