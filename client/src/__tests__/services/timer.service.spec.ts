import { type Provider, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONSTANTS } from '@constants';
import { CLOCK } from '@helpers';
import { PhoneTimerService, TimerService } from '@services';
import { MINUTE, NOON } from '../mocks/day.mock';
import { SAMPLE_RECIPE } from '../mocks/recipe.mock';
import { SAMPLE_TIMER } from '../mocks/timer.mock';
import { type FakePhone, takePhoneAway, useFakePhone } from '../support/fake-phone';
import { isAppHeld } from '../support/holds';
import { stepLine } from '../support/sample-timer';

describe('Given the timers', () => {
  let now: number;
  /** What else the app finds on the device. */
  let others: Provider[];

  /**
   * Opens the app, as if for the first time: nothing is left of it but what the browser kept.
   *
   * @returns its timers.
   */
  const openApp = (): TimerService => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), { provide: CLOCK, useValue: (): Date => new Date(now) }, ...others],
    });
    const timers = TestBed.inject(TimerService);
    TestBed.tick();
    return timers;
  };

  /**
   * Lets some time go by.
   *
   * @param milliseconds - how much.
   */
  const wait = (milliseconds: number): void => {
    TestBed.tick();
    now += milliseconds;
    vi.advanceTimersByTime(CONSTANTS.TIMER.TICK_MS);
  };

  /**
   * Reads how long each timer still has.
   *
   * @param timers - the timers.
   * @returns what the app shows of each.
   */
  const leftOf = (timers: TimerService): string[] => timers.lines().map(({ left }) => left);
  const idOf = (timers: TimerService, index = 0): string => timers.timers()[index]?.id ?? '';

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    localStorage.clear();
    now = NOON;
    others = [];
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('When the person starts the one of a step', () => {
    it('Then it is named after the step, and the time goes by', () => {
      expect.assertions(3);
      const timers = openApp();

      timers.start(SAMPLE_RECIPE, stepLine(1, 480));

      expect(timers.lines()).toEqual([
        {
          id: expect.stringMatching(/^[0-9a-f-]{36}$/) as string,
          recipeId: 'lemon-pasta',
          step: 1,
          label: 'Step 1 of it all · Lemon pasta',
          left: '8:00',
          state: 'running',
          onPhone: false,
        },
      ]);

      wait(MINUTE);

      expect(leftOf(timers)).toEqual(['7:00']);
      expect(timers.ringing()).toBe(false);
    });

    it('Then more than one goes at the same time, one for each step', () => {
      expect.assertions(1);
      const timers = openApp();

      timers.start(SAMPLE_RECIPE, stepLine(1, 480));
      timers.start(SAMPLE_RECIPE, stepLine(2, 60));
      timers.start({ id: 'pie', title: 'Pie' }, stepLine(1, 120));
      now += MINUTE;
      timers.start(SAMPLE_RECIPE, stepLine(1, 480));

      expect(timers.timers().map(({ recipeId, step, endsAt }) => [recipeId, step, endsAt - NOON])).toEqual([
        ['lemon-pasta', 1, 480_000],
        ['lemon-pasta', 2, 60_000],
        ['pie', 1, 120_000],
      ]);
    });

    it('Then a step that does not say how long it takes starts none', () => {
      expect.assertions(1);
      const timers = openApp();

      timers.start(SAMPLE_RECIPE, stepLine(1));

      expect(timers.timers()).toEqual([]);
    });
  });

  describe('When one ends', () => {
    it('Then it rings for five minutes, and says for how long it has been over', () => {
      expect.assertions(4);
      const timers = openApp();
      timers.start(SAMPLE_RECIPE, stepLine(1, 60));

      wait(MINUTE);

      expect(timers.ringing()).toBe(true);
      expect(leftOf(timers)).toEqual(['Finito']);

      wait(5 * MINUTE);

      expect(timers.ringing()).toBe(false);
      expect(leftOf(timers)).toEqual(['Finito da 5 min']);
    });

    it('Then a minute more starts it again, and there is nothing to pause', () => {
      expect.assertions(2);
      const timers = openApp();
      timers.start(SAMPLE_RECIPE, stepLine(1, 60));
      wait(3 * MINUTE);

      timers.togglePause(idOf(timers));

      expect(leftOf(timers)).toEqual(['Finito da 2 min']);

      timers.extend(idOf(timers));

      expect(leftOf(timers)).toEqual(['1:00']);
    });
  });

  describe('When the person changes one', () => {
    it('Then a minute more is added to it, running or paused, and not to the others', () => {
      expect.assertions(2);
      const timers = openApp();
      timers.start(SAMPLE_RECIPE, stepLine(1, 480));
      timers.start(SAMPLE_RECIPE, stepLine(2, 60));

      timers.extend(idOf(timers));

      expect(leftOf(timers)).toEqual(['9:00', '1:00']);

      timers.togglePause(idOf(timers, 1));
      now += MINUTE;
      timers.extend(idOf(timers, 1));

      expect(leftOf(timers)).toEqual(['8:00', '2:00']);
    });

    it('Then a paused one keeps the time it had, and goes on from there', () => {
      expect.assertions(3);
      const timers = openApp();
      timers.start(SAMPLE_RECIPE, stepLine(1, 480));
      wait(MINUTE);

      timers.togglePause(idOf(timers));
      now += 30 * MINUTE;

      expect(timers.lines()).toMatchObject([{ left: '7:00', state: 'paused' }]);

      timers.togglePause(idOf(timers));

      expect(timers.lines()).toMatchObject([{ left: '7:00', state: 'running' }]);

      wait(MINUTE);

      expect(leftOf(timers)).toEqual(['6:00']);
    });

    it('Then a stopped one goes, and the others stay', () => {
      expect.assertions(1);
      const timers = openApp();
      timers.start(SAMPLE_RECIPE, stepLine(1, 480));
      timers.start(SAMPLE_RECIPE, stepLine(2, 60));

      timers.stop(idOf(timers));

      expect(leftOf(timers)).toEqual(['1:00']);
    });
  });

  describe('When the iPhone can start its own', () => {
    let device: FakePhone;

    /**
     * Opens the app where the person has turned them on, and starts the timer of a step.
     *
     * @returns the timers.
     */
    const startThere = (): TimerService => {
      localStorage.setItem(CONSTANTS.PHONE_TIMER.STORAGE_KEY, 'on');
      const timers = openApp();
      timers.start(SAMPLE_RECIPE, stepLine(1, 480));
      return timers;
    };

    beforeEach(() => {
      device = useFakePhone();
      others = [device.provider];
    });

    afterEach(() => {
      takePhoneAway();
    });

    it('Then nothing starts there until the person asks for it', () => {
      expect.assertions(2);
      const timers = openApp();

      timers.start(SAMPLE_RECIPE, stepLine(1, 480));

      expect(device.shortcuts()).toEqual([]);
      expect(timers.lines()).toMatchObject([{ onPhone: false }]);
    });

    it('Then one starts there too, once, and it is the one that rings', () => {
      expect.assertions(5);
      const timers = startThere();

      timers.start(SAMPLE_RECIPE, stepLine(1, 480));
      timers.start(SAMPLE_RECIPE, stepLine(2));

      expect(device.shortcuts()).toEqual([['Timer di Menu', 'Timer di Menu: 480 secondi']]);
      expect(timers.lines()).toMatchObject([{ left: '8:00', state: 'running', onPhone: true }]);
      expect(isAppHeld(), 'the page has nothing to sound').toBe(false);

      wait(8 * MINUTE);

      expect(leftOf(timers)).toEqual(['Finito']);
      expect(timers.ringing()).toBe(false);
    });

    it.each([
      ['given a minute', (timers: TimerService, id: string): void => timers.extend(id)],
      [
        'paused and taken up again',
        (timers: TimerService, id: string): void => {
          timers.togglePause(id);
          timers.togglePause(id);
        },
      ],
    ])('Then one that is %s here rings here: the iPhone does not know of it', (_case, change) => {
      expect.assertions(3);
      const timers = startThere();

      change(timers, idOf(timers));

      expect(timers.lines()).toMatchObject([{ state: 'running', onPhone: false }]);
      expect(device.shortcuts(), 'nothing more starts there').toHaveLength(1);

      wait(9 * MINUTE);

      expect(timers.ringing()).toBe(true);
    });

    it('Then once the person turns them off the ones still going ring here', () => {
      expect.assertions(2);
      const timers = startThere();

      TestBed.inject(PhoneTimerService).turn(false);

      expect(timers.lines()).toMatchObject([{ state: 'running', onPhone: false }]);

      wait(8 * MINUTE);

      expect(timers.ringing()).toBe(true);
    });
  });

  it('Then the app does not start again while one is still to be heard: a new page could not sound', () => {
    expect.assertions(4);
    const timers = openApp();

    expect(isAppHeld()).toBe(false);

    timers.start(SAMPLE_RECIPE, stepLine(1, 60));

    expect(isAppHeld()).toBe(true);

    timers.togglePause(idOf(timers));

    expect(isAppHeld(), 'paused, it is in the browser').toBe(false);

    timers.togglePause(idOf(timers));
    now += 6 * MINUTE;

    expect(isAppHeld(), 'it has rung').toBe(false);
  });

  it('Then nothing wakes the phone when none is going', () => {
    expect.assertions(3);
    const timers = openApp();

    expect(vi.getTimerCount()).toBe(0);

    timers.start(SAMPLE_RECIPE, stepLine(1, 480));
    TestBed.tick();

    expect(vi.getTimerCount()).toBe(1);

    timers.togglePause(idOf(timers));
    TestBed.tick();

    expect(vi.getTimerCount()).toBe(0);
  });

  describe('When the app was closed meanwhile', () => {
    it('Then they are where the clock says', () => {
      expect.assertions(2);
      const before = openApp();
      before.start(SAMPLE_RECIPE, stepLine(1, 480));
      before.start(SAMPLE_RECIPE, stepLine(2, 60));
      now += 2 * MINUTE;

      const timers = openApp();

      expect(leftOf(timers)).toEqual(['6:00', 'Finito da 1 min']);
      expect(timers.ringing()).toBe(true);
    });

    it('Then one that ended yesterday is not there any more', () => {
      expect.assertions(1);
      localStorage.setItem(CONSTANTS.TIMERS_STORAGE_KEY, JSON.stringify([SAMPLE_TIMER]));
      now += 24 * 60 * MINUTE;

      expect(openApp().timers()).toEqual([]);
    });
  });

  describe('When the app is open in another window', () => {
    it('Then what changes there changes here, until this one closes', () => {
      expect.assertions(4);
      const timers = openApp();

      localStorage.setItem(CONSTANTS.TIMERS_STORAGE_KEY, JSON.stringify([SAMPLE_TIMER]));
      dispatchEvent(new StorageEvent('storage', { key: 'another' }));

      expect(timers.timers()).toEqual([]);

      dispatchEvent(new StorageEvent('storage', { key: CONSTANTS.TIMERS_STORAGE_KEY }));

      expect(timers.timers()).toEqual([SAMPLE_TIMER]);

      localStorage.removeItem(CONSTANTS.TIMERS_STORAGE_KEY);
      dispatchEvent(new StorageEvent('storage', { key: CONSTANTS.TIMERS_STORAGE_KEY }));

      expect(timers.timers()).toEqual([]);

      TestBed.resetTestingModule();
      localStorage.setItem(CONSTANTS.TIMERS_STORAGE_KEY, JSON.stringify([SAMPLE_TIMER]));
      dispatchEvent(new StorageEvent('storage', { key: CONSTANTS.TIMERS_STORAGE_KEY }));

      expect(timers.timers()).toEqual([]);
    });
  });

  describe('When the browser refuses its storage', () => {
    it('Then a timer still goes, until the app closes', () => {
      expect.assertions(2);
      const refuse = (): never => {
        throw new DOMException('The storage is off.', 'SecurityError');
      };
      vi.spyOn(Storage.prototype, 'getItem').mockImplementation(refuse);
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse);
      const timers = openApp();

      expect(timers.timers()).toEqual([]);

      timers.start(SAMPLE_RECIPE, stepLine(1, 480));

      expect(leftOf(timers)).toEqual(['8:00']);
    });
  });
});
