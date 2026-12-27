import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { logger, newPushKeys } from '@helpers';
import { pushIntegration } from '@integrations';
import { pushRepository } from '@repositories';
import { PushService } from '@services';
import { sampleBrowser } from '../support/sample-push.ts';

// The repository and the integration are replaced here, at the service's edges: each has a spec of its own.
describe('Given the push service', () => {
  const NOTIFICATION = { title: 'Timer: Soup', body: 'Let it simmer', path: '/ricette/soup' };
  const keys = newPushKeys();

  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(pushRepository, 'keys').mockResolvedValue(keys);
    vi.spyOn(pushRepository, 'putDevice').mockResolvedValue();
    vi.spyOn(pushRepository, 'removeDevice').mockResolvedValue();
    vi.spyOn(pushIntegration, 'send').mockResolvedValue(true);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('When a browser asks for the api’s key', () => {
    it('Then it gets the public one', async () => {
      expect.assertions(1);

      await expect(new PushService().publicKey()).resolves.toBe(keys.publicKey);
    });

    it('Then the first time the api makes its keys, and gives the ones that were saved', async () => {
      expect.assertions(2);
      vi.mocked(pushRepository.keys).mockResolvedValue(undefined);
      vi.spyOn(pushRepository, 'addKeys').mockResolvedValue(keys);

      await expect(new PushService().publicKey()).resolves.toBe(keys.publicKey);
      expect(pushRepository.addKeys).toHaveBeenCalledExactlyOnceWith({
        publicKey: expect.stringMatching(/^[\w-]{87}$/),
        privateKey: expect.stringMatching(/^[\w-]{43}$/),
      });
    });
  });

  describe('When a device asks for the notifications', () => {
    it('Then it is remembered', async () => {
      expect.assertions(1);
      const { device } = sampleBrowser();

      await new PushService().addDevice(device);

      expect(pushRepository.putDevice).toHaveBeenCalledExactlyOnceWith(device);
    });

    it('Then one whose address is not a push service’s is a 400, and is not', async () => {
      expect.assertions(2);
      const { device } = sampleBrowser({ endpoint: 'https://192.168.1.10/admin' });

      await expect(new PushService().addDevice(device)).rejects.toMatchObject({
        statusCode: 400,
        message: 'endpoint is not the address of a push service',
      });
      expect(pushRepository.putDevice).not.toHaveBeenCalled();
    });
  });

  describe('When there is something to say', () => {
    const [phone, tablet] = [sampleBrowser().device, sampleBrowser({ origin: 'https://other.test' }).device];

    beforeEach(() => {
      vi.spyOn(pushRepository, 'devices').mockResolvedValue([phone, tablet]);
      vi.spyOn(logger, 'info');
      vi.spyOn(logger, 'warn');
    });

    /** Says it, with all the time the new tries wait for. */
    async function notify(): Promise<void> {
      await Promise.all([new PushService().notify(NOTIFICATION), vi.runAllTimersAsync()]);
    }

    /**
     * @param endpoint - a device's address.
     * @returns how many times the device was sent something.
     */
    const triesOf = (endpoint: string): number =>
      vi.mocked(pushIntegration.send).mock.calls.filter(([device]) => device.endpoint === endpoint).length;

    it('Then every device gets it once, with the address the app has for it', async () => {
      expect.assertions(3);

      await notify();

      expect(
        vi.mocked(pushIntegration.send).mock.calls.map(([device, message, used]) => ({
          device,
          leadsTo: (JSON.parse(message) as { notification: { navigate: string } }).notification.navigate,
          used,
        })),
      ).toStrictEqual([
        { device: phone, leadsTo: 'https://menu.test/ricette/soup', used: keys },
        { device: tablet, leadsTo: 'https://other.test/ricette/soup', used: keys },
      ]);
      expect(pushRepository.removeDevice).not.toHaveBeenCalled();
      expect(logger.info).toHaveBeenCalledExactlyOnceWith('A notification reached 2 devices of 2');
    });

    it('Then a device that is gone is forgotten, and the others get it', async () => {
      expect.assertions(4);
      vi.mocked(pushIntegration.send).mockImplementation(async ({ endpoint }) =>
        Promise.resolve(endpoint !== phone.endpoint),
      );

      await notify();

      expect(pushRepository.removeDevice).toHaveBeenCalledExactlyOnceWith(phone.endpoint);
      expect(triesOf(phone.endpoint)).toBe(1);
      expect(triesOf(tablet.endpoint)).toBe(1);
      expect(logger.info).toHaveBeenCalledExactlyOnceWith('A notification reached 1 devices of 2');
    });

    it('Then a message that does not get through is tried again, and reaches the device', async () => {
      expect.assertions(3);
      vi.mocked(pushIntegration.send).mockRejectedValueOnce(new Error('no network')).mockResolvedValue(true);

      await notify();

      expect(triesOf(phone.endpoint)).toBe(2);
      expect(triesOf(tablet.endpoint)).toBe(1);
      expect(logger.warn).not.toHaveBeenCalled();
    });

    it('Then one that never gets through is left after four tries in 21 seconds, and the log says why', async () => {
      expect.assertions(4);
      const start = Date.now();
      vi.mocked(pushRepository.devices).mockResolvedValue([phone]);
      vi.mocked(pushIntegration.send).mockRejectedValue(
        new Error('web.push.apple.com answered 403: {"reason":"BadJwtToken"}', { cause: 'the clock is wrong' }),
      );

      await notify();

      expect(triesOf(phone.endpoint)).toBe(4);
      expect(Date.now() - start).toBe(21_000);
      expect(logger.warn).toHaveBeenCalledExactlyOnceWith('A notification did not reach a device', {
        reason: 'Error: web.push.apple.com answered 403: {"reason":"BadJwtToken"}',
        cause: 'the clock is wrong',
      });
      expect(pushRepository.removeDevice).not.toHaveBeenCalled();
    });
  });
});
