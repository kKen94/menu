import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { logger } from '@helpers';
import type { Alarm } from '@models';
import { alarmRepository } from '@repositories';
import { AlarmService, homeService, pushService } from '@services';
import { TIMER_ID } from '../mocks/alarm.mock.ts';
import { sampleAlarm, sampleNewAlarm } from '../support/sample-alarm.ts';

// The database is a map here, with what the repository's own spec checks on a real Postgres; the time is the test's.
describe('Given the alarm service', () => {
  const NOW = new Date('2026-12-27T12:00:00Z');
  let saved: Map<string, Alarm>;

  beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
    saved = new Map();
    vi.spyOn(alarmRepository, 'all').mockImplementation(async () => Promise.resolve([...saved.values()]));
    vi.spyOn(alarmRepository, 'find').mockImplementation(async id => Promise.resolve(saved.get(id)));
    vi.spyOn(alarmRepository, 'put').mockImplementation(async alarm => {
      saved.set(alarm.id, alarm);
      return Promise.resolve();
    });
    vi.spyOn(alarmRepository, 'remove').mockImplementation(async (id, ringsAt) => {
      const isRight = ringsAt === undefined || saved.get(id)?.ringsAt.getTime() === ringsAt.getTime();
      return Promise.resolve(isRight && saved.delete(id));
    });
    vi.spyOn(homeService, 'tell').mockResolvedValue('not_connected');
    vi.spyOn(pushService, 'notify').mockResolvedValue();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  /**
   * @param seconds - how long to wait.
   * @returns how many times something has rung since the test began.
   */
  async function ringsAfter(seconds: number): Promise<number> {
    await vi.advanceTimersByTimeAsync(seconds * 1000);
    return vi.mocked(pushService.notify).mock.calls.length;
  }

  describe('When a timer sets its alarm', () => {
    it('Then it rings at its time, once, with its words, and then it is gone', async () => {
      expect.assertions(5);
      await new AlarmService().set(TIMER_ID, sampleNewAlarm({ seconds: 600 }));

      expect(saved.get(TIMER_ID)).toStrictEqual(sampleAlarm({ ringsAt: new Date('2026-12-27T12:10:00Z') }));
      await expect(ringsAfter(599)).resolves.toBe(0);
      await expect(ringsAfter(1)).resolves.toBe(1);
      expect(pushService.notify).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Timer: Soup', body: 'Let it simmer', path: '/ricette/soup' }),
      );
      expect(saved.size).toBe(0);
    });

    it('Then set again, for more or for less, it rings at the new time alone', async () => {
      expect.assertions(4);
      const service = new AlarmService();
      await service.set(TIMER_ID, sampleNewAlarm({ seconds: 60 }));
      await service.set(TIMER_ID, sampleNewAlarm({ seconds: 120 }));

      await expect(ringsAfter(60)).resolves.toBe(0);

      await service.set(TIMER_ID, sampleNewAlarm({ seconds: 10 }));

      await expect(ringsAfter(10)).resolves.toBe(1);
      await expect(ringsAfter(600)).resolves.toBe(1);
      expect(saved.size).toBe(0);
    });

    it('Then the alarms of two timers ring each at its own time', async () => {
      expect.assertions(2);
      const service = new AlarmService();
      await service.set(TIMER_ID, sampleNewAlarm({ seconds: 60 }));
      await service.set(randomUUID(), sampleNewAlarm({ seconds: 90 }));

      await expect(ringsAfter(60)).resolves.toBe(1);
      await expect(ringsAfter(30)).resolves.toBe(2);
    });

    it('Then something wrong is a 400 that says all of it, and nothing is set', async () => {
      expect.assertions(3);

      await expect(new AlarmService().set('soup', sampleNewAlarm({ seconds: 0 }))).rejects.toMatchObject({
        statusCode: 400,
        message:
          'id is not a UUID in lower case; seconds is 0: the time an alarm waits goes from 1 to 604800, in whole numbers',
      });
      expect(saved.size).toBe(0);
      await expect(ringsAfter(600)).resolves.toBe(0);
    });
  });

  describe('When a timer takes its alarm away', () => {
    it('Then it does not ring, and one that is not there changes nothing', async () => {
      expect.assertions(2);
      const service = new AlarmService();
      await service.set(TIMER_ID, sampleNewAlarm({ seconds: 60 }));

      await service.cancel(TIMER_ID);
      await service.cancel(randomUUID());

      await expect(ringsAfter(600)).resolves.toBe(0);
      expect(saved.size).toBe(0);
    });

    it('Then what is not an id is a 400', async () => {
      expect.assertions(1);

      await expect(new AlarmService().cancel('soup')).rejects.toMatchObject({
        statusCode: 400,
        message: 'id is not a UUID in lower case',
      });
    });
  });

  describe('When Home Assistant is there', () => {
    const STARTED = Math.floor(NOW.getTime() / 1000);

    /**
     * @returns what it was told, in order.
     */
    const told = (): unknown[] => vi.mocked(homeService.tell).mock.calls.map(([event]) => event);

    it('Then it hears of a timer when it starts, once its alarm is set, and the answer is what it made of it', async () => {
      expect.assertions(3);
      let setBefore: boolean | undefined;
      vi.mocked(homeService.tell).mockImplementation(async () => {
        setBefore = saved.has(TIMER_ID);
        return Promise.resolve('taken');
      });

      const answer = await new AlarmService().set(
        TIMER_ID,
        sampleNewAlarm({ seconds: 90, runningTitle: 'Soup', runningBody: 'Step 3: let it simmer' }),
      );

      expect(answer).toBe('taken');
      expect(setBefore).toBe(true);
      expect(told()).toStrictEqual([
        {
          event: 'timer_started',
          id: TIMER_ID,
          title: 'Soup',
          body: 'Step 3: let it simmer',
          path: '/ricette/soup',
          startedAt: STARTED,
          endsAt: STARTED + 90,
        },
      ]);
    });

    it('Then it rings in place of the notification, when it says it has', async () => {
      expect.assertions(3);
      vi.mocked(homeService.tell).mockResolvedValue('taken');
      await new AlarmService().set(TIMER_ID, sampleNewAlarm({ seconds: 60 }));

      await expect(ringsAfter(60)).resolves.toBe(0);
      expect(told().at(-1)).toStrictEqual({
        event: 'timer_ended',
        id: TIMER_ID,
        title: 'Timer: Soup',
        body: 'Let it simmer',
        path: '/ricette/soup',
      });
      expect(saved.size).toBe(0);
    });

    it('Then the notification rings when it had the timer, and does not answer at the end', async () => {
      expect.assertions(4);
      vi.mocked(homeService.tell).mockResolvedValueOnce('taken').mockResolvedValue('no_answer');
      await new AlarmService().set(TIMER_ID, sampleNewAlarm({ seconds: 60 }));

      await expect(ringsAfter(60)).resolves.toBe(1);
      expect(told()).toHaveLength(2);
      expect(pushService.notify).toHaveBeenCalledWith({
        title: 'Timer: Soup',
        body: 'Let it simmer',
        path: '/ricette/soup',
      });
      expect(saved.size).toBe(0);
    });

    it('Then the alarm rings at its time even while it is still thinking about the start', async () => {
      expect.assertions(1);
      vi.mocked(homeService.tell).mockImplementationOnce(async () => Promise.withResolvers<never>().promise);
      void new AlarmService().set(TIMER_ID, sampleNewAlarm({ seconds: 3 }));

      await expect(ringsAfter(3)).resolves.toBe(1);
    });

    it('Then it hears when a timer stops, and not of one that had no alarm any more', async () => {
      expect.assertions(1);
      const service = new AlarmService();
      await service.set(TIMER_ID, sampleNewAlarm({ seconds: 60 }));
      vi.mocked(homeService.tell).mockClear();

      await service.cancel(TIMER_ID);
      await service.cancel(TIMER_ID);

      expect(told()).toStrictEqual([{ event: 'timer_cancelled', id: TIMER_ID }]);
    });

    it('Then one whose time went by long ago is taken off the phone, without a sound', async () => {
      expect.assertions(3);
      saved.set(TIMER_ID, sampleAlarm({ ringsAt: new Date('2026-12-27T10:59:59Z') }));

      await new AlarmService().start();

      await expect(ringsAfter(0)).resolves.toBe(0);
      expect(told()).toStrictEqual([{ event: 'timer_cancelled', id: TIMER_ID }]);
      expect(saved.size).toBe(0);
    });
  });

  describe('When the api starts again', () => {
    it('Then the alarms set before ring at their time', async () => {
      expect.assertions(2);
      saved.set(TIMER_ID, sampleAlarm({ ringsAt: new Date('2026-12-27T12:01:00Z') }));

      await new AlarmService().start();

      await expect(ringsAfter(59)).resolves.toBe(0);
      await expect(ringsAfter(1)).resolves.toBe(1);
    });

    it.each([
      ['an hour late rings at once', '2026-12-27T11:00:00Z', 1],
      ['later than that goes without a word', '2026-12-27T10:59:59Z', 0],
    ])('Then one that is %s', async (_case, ringsAt, rings) => {
      expect.assertions(2);
      saved.set(TIMER_ID, sampleAlarm({ ringsAt: new Date(ringsAt) }));

      await new AlarmService().start();

      await expect(ringsAfter(0)).resolves.toBe(rings);
      expect(saved.size).toBe(0);
    });
  });

  describe('When the api stops', () => {
    it('Then nothing more rings, and what is still to ring stays for the next start', async () => {
      expect.assertions(2);
      const service = new AlarmService();
      await service.set(TIMER_ID, sampleNewAlarm({ seconds: 60 }));

      await service.stop();

      await expect(ringsAfter(600)).resolves.toBe(0);
      expect(saved.size).toBe(1);
    });

    it('Then it waits for the alarm that is ringing', async () => {
      expect.assertions(2);
      const service = new AlarmService();
      vi.mocked(pushService.notify).mockImplementation(async () => new Promise(resolve => setTimeout(resolve, 5_000)));
      await service.set(TIMER_ID, sampleNewAlarm({ seconds: 60 }));
      await vi.advanceTimersByTimeAsync(60_000);
      let hasStopped = false;

      const stopping = service.stop().then(() => (hasStopped = true));
      await vi.advanceTimersByTimeAsync(4_999);

      expect(hasStopped).toBe(false);

      await vi.advanceTimersByTimeAsync(1);
      await stopping;

      expect(saved.size).toBe(0);
    });
  });

  describe('When the time in the database is not the one the api was waiting for', () => {
    it('Then the database is right: it rings then, not before', async () => {
      expect.assertions(2);
      await new AlarmService().set(TIMER_ID, sampleNewAlarm({ seconds: 60 }));
      saved.set(TIMER_ID, sampleAlarm({ ringsAt: new Date('2026-12-27T12:01:30Z') }));

      await expect(ringsAfter(60)).resolves.toBe(0);
      await expect(ringsAfter(30)).resolves.toBe(1);
    });

    it('Then one that is no longer there does not ring', async () => {
      expect.assertions(1);
      await new AlarmService().set(TIMER_ID, sampleNewAlarm({ seconds: 60 }));
      saved.clear();

      await expect(ringsAfter(600)).resolves.toBe(0);
    });

    it('Then one set again while it rings stays, for its new time', async () => {
      expect.assertions(3);
      const service = new AlarmService();
      vi.mocked(pushService.notify).mockImplementationOnce(async () => {
        await service.set(TIMER_ID, sampleNewAlarm({ seconds: 60 }));
      });
      await service.set(TIMER_ID, sampleNewAlarm({ seconds: 60 }));

      await expect(ringsAfter(60)).resolves.toBe(1);
      expect(saved.size).toBe(1);
      await expect(ringsAfter(60)).resolves.toBe(2);
    });
  });

  describe('When something breaks while an alarm rings', () => {
    it.each([
      ['an error', new Error('the database is gone'), /^Error: the database is gone\n/],
      ['anything else', 'the database is gone', /^the database is gone$/],
    ])(
      'Then after %s it tries again five seconds later, until it rings, and the log says why',
      async (...[, thrown, stack]) => {
        expect.assertions(4);
        vi.spyOn(logger, 'error');
        await new AlarmService().set(TIMER_ID, sampleNewAlarm({ seconds: 60 }));
        vi.mocked(alarmRepository.find).mockRejectedValueOnce(thrown);

        await expect(ringsAfter(64)).resolves.toBe(0);
        expect(logger.error).toHaveBeenCalledExactlyOnceWith('An alarm could not ring, and will try again', {
          stack: expect.stringMatching(stack),
        });
        await expect(ringsAfter(1)).resolves.toBe(1);
        expect(saved.size).toBe(0);
      },
    );
  });
});
