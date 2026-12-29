import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, type TestRequest, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONSTANTS } from '@constants';
import { CLOCK } from '@helpers';
import { errorInterceptor } from '@interceptors';
import { AlarmService, HomeService, NotificationService, TimerService } from '@services';
import { NOON } from '../mocks/day.mock';
import { SAMPLE_RECIPE } from '../mocks/recipe.mock';
import { SAMPLE_TIMER, TIMER_ON_PHONE } from '../mocks/timer.mock';
import { takePhoneAway, useFakePhone } from '../support/fake-phone';
import { useFakePush } from '../support/fake-push';
import { stepLine } from '../support/sample-timer';

describe('Given the alarms of the timers', () => {
  let alarms: AlarmService;
  let http: HttpTestingController;
  let now: number;
  let timers: TimerService;

  /** Lets the app follow what just happened: it does it a moment later. */
  const settle = async (): Promise<void> => {
    TestBed.tick();
    await new Promise(resolve => setTimeout(resolve));
    TestBed.tick();
  };

  /**
   * Opens the app, as if for the first time: nothing is left of it but what the browser kept.
   *
   * @param permission - what the person has said of the notifications.
   */
  const openApp = async (permission: NotificationPermission = 'default'): Promise<void> => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        useFakePush(permission).provider,
        { provide: CLOCK, useValue: (): Date => new Date(now) },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    alarms = TestBed.inject(AlarmService);
    timers = TestBed.inject(TimerService);
    await settle();
  };

  /**
   * Opens the app with the sample timer, which the browser kept.
   *
   * @param known - what it kept of the alarms.
   */
  const openWithTimer = async (known: Record<string, number> = {}): Promise<void> => {
    localStorage.setItem(CONSTANTS.TIMERS_STORAGE_KEY, JSON.stringify([SAMPLE_TIMER]));
    localStorage.setItem(CONSTANTS.ALARMS_STORAGE_KEY, JSON.stringify(known));
    await openApp();
  };

  /**
   * Takes the one request there is.
   *
   * @returns the request.
   */
  const takeRequest = async (): Promise<TestRequest> => {
    await settle();
    return http.expectOne(() => true);
  };

  /**
   * Answers the one request there is, as the api does: to an alarm that is set, with what Home Assistant made of it.
   *
   * @param home - what it made of it.
   * @returns what was asked: the method, the address, and in how many seconds the alarm rings.
   */
  const answer = async (home = 'not_connected'): Promise<unknown[]> => {
    const asked = await takeRequest();
    asked.flush(asked.request.method === 'PUT' ? { home } : null);
    await settle();
    return [asked.request.method, asked.request.url, (asked.request.body as { seconds: number } | null)?.seconds];
  };

  /** Has the network lose the one request there is. */
  const lose = async (): Promise<void> => {
    (await takeRequest()).error(new ProgressEvent('error'));
    await settle();
  };

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    localStorage.clear();
    now = NOON;
  });

  afterEach(() => {
    takePhoneAway();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('Then the api follows a timer: from when it starts, through every change, until it stops', async () => {
    expect.assertions(6);
    await openWithTimer();
    const address = `/api/alarms/${SAMPLE_TIMER.id}`;

    await expect(answer()).resolves.toEqual(['PUT', address, 480]);

    now += 60_000;
    timers.extend(SAMPLE_TIMER.id);

    await expect(answer()).resolves.toEqual(['PUT', address, 480]);

    timers.togglePause(SAMPLE_TIMER.id);

    await expect(answer()).resolves.toEqual(['DELETE', address, undefined]);

    timers.togglePause(SAMPLE_TIMER.id);

    await expect(answer()).resolves.toEqual(['PUT', address, 480]);

    timers.stop(SAMPLE_TIMER.id);

    await expect(answer()).resolves.toEqual(['DELETE', address, undefined]);

    await settle();

    expect(http.match(() => true)).toHaveLength(0);
  });

  it('Then of one the iPhone rings for the api hears nothing, until it is changed here', async () => {
    expect.assertions(2);
    useFakePhone();
    localStorage.setItem(CONSTANTS.PHONE_TIMER.STORAGE_KEY, 'on');
    localStorage.setItem(CONSTANTS.TIMERS_STORAGE_KEY, JSON.stringify([TIMER_ON_PHONE]));
    await openApp('granted');

    expect(
      http.match(() => true),
      'neither the timer nor where to notify',
    ).toHaveLength(0);

    await openApp();
    timers.extend(TIMER_ON_PHONE.id);

    await expect(answer()).resolves.toEqual(['PUT', `/api/alarms/${TIMER_ON_PHONE.id}`, 540]);
  });

  it('Then the changes go one at a time, and the ones that come meanwhile go too', async () => {
    expect.assertions(4);
    await openWithTimer();
    timers.start(SAMPLE_RECIPE, stepLine(2, 60));
    await settle();

    const [method, address] = await answer();

    expect([method, address]).toEqual(['PUT', `/api/alarms/${SAMPLE_TIMER.id}`]);
    await expect(answer()).resolves.toEqual(['PUT', `/api/alarms/${timers.timers()[1]?.id}`, 60]);
    expect(http.match(() => true)).toHaveLength(0);
    expect(alarms.problem()).toBeUndefined();
  });

  it('Then one that has rung is not taken away: the api forgets it by itself', async () => {
    expect.assertions(1);
    await openWithTimer();
    await answer();

    now = SAMPLE_TIMER.endsAt;
    timers.stop(SAMPLE_TIMER.id);
    await settle();

    expect(http.match(() => true)).toHaveLength(0);
  });

  describe('When the app was closed meanwhile', () => {
    it('Then what the api knows already is not sent again', async () => {
      expect.assertions(1);

      await openWithTimer({ [SAMPLE_TIMER.id]: SAMPLE_TIMER.endsAt });

      expect(http.match(() => true)).toHaveLength(0);
    });

    it('Then an alarm left over from a timer that is gone is taken away', async () => {
      expect.assertions(2);
      localStorage.setItem(CONSTANTS.ALARMS_STORAGE_KEY, JSON.stringify({ [SAMPLE_TIMER.id]: SAMPLE_TIMER.endsAt }));
      await openApp();

      await expect(answer()).resolves.toEqual(['DELETE', `/api/alarms/${SAMPLE_TIMER.id}`, undefined]);
      expect(localStorage.getItem(CONSTANTS.ALARMS_STORAGE_KEY)).toBe('{}');
    });
  });

  describe('When the network is lost', () => {
    it('Then it says so, and tries again on its own', async () => {
      expect.assertions(4);
      await openWithTimer();

      await lose();

      expect([alarms.problem(), alarms.unknown()]).toEqual(['offline', 'offline']);
      expect(http.match(() => true)).toHaveLength(0);

      now += 10_000;
      vi.advanceTimersByTime(CONSTANTS.ALARM.RETRY_MS);

      await expect(answer()).resolves.toEqual(['PUT', `/api/alarms/${SAMPLE_TIMER.id}`, 470]);
      expect(alarms.problem()).toBeUndefined();
    });

    it('Then it does not ask twice while a request is on its way', async () => {
      expect.assertions(1);
      await openWithTimer();

      alarms.send();
      await settle();

      expect(http.match(() => true)).toHaveLength(1);
    });
  });

  describe('When Home Assistant is connected', () => {
    it('Then what it made of the last timer is known, and a timer that stops does not change it', async () => {
      expect.assertions(3);
      await openWithTimer();
      const home = TestBed.inject(HomeService);

      await answer('taken');

      expect(home.answer()).toBe('taken');

      timers.extend(SAMPLE_TIMER.id);
      await answer('no_answer');

      expect(home.answer()).toBe('no_answer');

      timers.stop(SAMPLE_TIMER.id);
      await answer();

      expect(home.answer()).toBe('no_answer');
    });
  });

  describe('When it is only a trial', () => {
    it('Then the api rings in a few seconds, on this device too, and no timer is there', async () => {
      expect.assertions(6);
      await openApp();
      const register = vi.spyOn(TestBed.inject(NotificationService), 'register').mockResolvedValue();

      const trying = alarms.tryOut();
      const [method, address, seconds] = await answer('taken');

      expect([method, seconds]).toEqual(['PUT', 15]);
      expect(address).toMatch(/^\/api\/alarms\/[\da-f-]{36}$/);
      expect(register).toHaveBeenCalledOnce();
      await expect(trying).resolves.toBeUndefined();
      expect(TestBed.inject(HomeService).answer()).toBe('taken');
      expect(timers.timers()).toHaveLength(0);
    });

    it('Then another one takes its place, as a timer of its own', async () => {
      expect.assertions(3);
      await openApp();
      vi.spyOn(TestBed.inject(NotificationService), 'register').mockResolvedValue();
      const first = alarms.tryOut();
      const [, address] = await answer();
      await first;

      const second = alarms.tryOut();

      await expect(answer()).resolves.toEqual(['DELETE', address, undefined]);

      const [method, itsOwn] = await answer();
      await second;

      expect(method).toBe('PUT');
      expect(itsOwn).not.toBe(address);
    });

    it('Then one that does not get through says why', async () => {
      expect.assertions(1);
      await openApp();
      vi.spyOn(TestBed.inject(NotificationService), 'register').mockResolvedValue();

      const trying = alarms.tryOut();
      await lose();

      await expect(trying).resolves.toBe('offline');
    });
  });

  describe('When there is a timer', () => {
    it('Then the api is told of this device too, and what is wrong there is said', async () => {
      expect.assertions(3);
      await openApp();
      const notifications = TestBed.inject(NotificationService);
      const register = vi.spyOn(notifications, 'register').mockResolvedValue();
      alarms.send();

      expect(register).not.toHaveBeenCalled();

      timers.start(SAMPLE_RECIPE, stepLine(1, 480));
      await settle();

      expect(register).toHaveBeenCalledOnce();
      expect(alarms.problem()).toBe(notifications.problem());
    });
  });

  describe('When the browser refuses its storage', () => {
    it('Then the alarms still follow the timers, until the app closes', async () => {
      expect.assertions(1);
      const refuse = (): never => {
        throw new DOMException('The storage is off.', 'SecurityError');
      };
      vi.spyOn(Storage.prototype, 'getItem').mockImplementation(refuse);
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse);
      await openApp();

      timers.start(SAMPLE_RECIPE, stepLine(1, 480));
      await answer();
      const started = timers.timers()[0]?.id ?? '';
      timers.stop(started);

      await expect(answer()).resolves.toEqual(['DELETE', `/api/alarms/${started}`, undefined]);
    });
  });
});
