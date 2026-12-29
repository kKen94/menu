import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TimerDockComponent } from '@components';
import { CONSTANTS } from '@constants';
import { CLOCK } from '@helpers';
import type { AlertState, HomeAnswer, LoadProblem, Timer } from '@models';
import { AlarmService, ChimeService, HomeService, NotificationService } from '@services';
import { NOON } from '../mocks/day.mock';
import { ENDED_TIMER, SAMPLE_TIMER, TIMER_NAME, TIMER_ON_PHONE } from '../mocks/timer.mock';
import { takePhoneAway, useFakePhone } from '../support/fake-phone';
import { find, textOf } from '../support/render';

describe('Given the bar of the timers', () => {
  const notifications = { state: signal<AlertState>('on'), allow: vi.fn(() => Promise.resolve()) };
  const alarms = {
    problem: signal<LoadProblem | undefined>(undefined),
    unknown: signal<LoadProblem | undefined>(undefined),
    send: vi.fn(),
  };
  const home = { answer: signal<HomeAnswer>('not_connected') };
  const chime = { unlock: vi.fn() };
  let fixture: ComponentFixture<TimerDockComponent>;
  let element: HTMLElement;

  /**
   * Opens the app with some timers, which the browser kept.
   *
   * @param timers - the timers.
   */
  const open = (...timers: Timer[]): void => {
    localStorage.setItem(CONSTANTS.TIMERS_STORAGE_KEY, JSON.stringify(timers));
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: CLOCK, useValue: (): Date => new Date(NOON) },
        { provide: NotificationService, useValue: notifications },
        { provide: AlarmService, useValue: alarms },
        { provide: ChimeService, useValue: chime },
        { provide: HomeService, useValue: home },
      ],
    });
    fixture = TestBed.createComponent(TimerDockComponent);
    element = fixture.nativeElement as HTMLElement;
    // On the page, so the keyboard can be on it.
    document.body.append(element);
    fixture.detectChanges();
  };

  const press = async (label: string): Promise<void> => {
    const button = find(element, `[aria-label="${label}"]`);
    button.focus();
    button.click();
    fixture.detectChanges();
    await fixture.whenStable();
  };
  const rows = (): string[] => [...element.querySelectorAll('[data-automation=timer]')].map(textOf);
  const states = (): (string | undefined)[] =>
    [...element.querySelectorAll<HTMLElement>('[data-automation=timer]')].map(({ dataset }) => dataset['state']);

  beforeEach(() => {
    notifications.state.set('on');
    alarms.problem.set(undefined);
    alarms.unknown.set(undefined);
    home.answer.set('not_connected');
  });

  afterEach(() => {
    element.remove();
    localStorage.clear();
    takePhoneAway();
  });

  it('Then with no timer there is nothing to see, and a press gets no sound ready', () => {
    expect.assertions(2);

    open();
    document.body.click();

    expect(textOf(element)).toBe('');
    expect(chime.unlock).not.toHaveBeenCalled();
  });

  it('Then each says how long it has, and leads to the steps of its recipe', () => {
    expect.assertions(3);

    open(SAMPLE_TIMER, ENDED_TIMER);

    expect(rows()).toEqual([`8:00 ${TIMER_NAME} +1`, 'Finito da 2 min Melt the butter · Lemon pasta +1']);
    expect(states()).toEqual(['running', 'ended']);
    expect(find(element, 'a').getAttribute('href')).toBe('/ricette/lemon-pasta?vista=passi');
  });

  it('Then it is given a minute, paused, and taken up again', async () => {
    expect.assertions(3);
    open(SAMPLE_TIMER);

    await press(`+1 minuto, ${TIMER_NAME}`);

    expect(rows()).toEqual([`9:00 ${TIMER_NAME} +1`]);

    await press(`Metti in pausa, ${TIMER_NAME}`);

    expect(rows()).toEqual([`9:00 in pausa ${TIMER_NAME} +1`]);

    await press(`Riprendi, ${TIMER_NAME}`);

    expect(states()).toEqual(['running']);
  });

  it('Then stopping one takes it away, and the keyboard keeps its place', async () => {
    expect.assertions(4);
    open(SAMPLE_TIMER, ENDED_TIMER);

    await press(`Ferma il timer, ${TIMER_NAME}`);

    expect(states()).toEqual(['ended']);
    expect(document.activeElement).toBe(element);

    await press('Ferma il timer, Melt the butter · Lemon pasta');

    expect(rows()).toEqual([]);
    expect(document.activeElement).toBe(element);
  });

  it('Then one that has ended is said aloud, and cannot be paused', () => {
    expect.assertions(2);

    open(SAMPLE_TIMER, ENDED_TIMER);

    expect(textOf(find(element, '[role=status]'))).toBe('Timer finito: Melt the butter · Lemon pasta');
    expect(element.querySelectorAll('[aria-label^="Metti in pausa"]')).toHaveLength(1);
  });

  it('Then any press gets the sound ready, wherever it is', () => {
    expect.assertions(1);
    open(SAMPLE_TIMER);

    document.body.click();

    expect(chime.unlock).toHaveBeenCalledOnce();
  });

  it('Then when the network comes back the api is told what it missed', () => {
    expect.assertions(1);
    open(SAMPLE_TIMER);

    dispatchEvent(new Event('online'));

    expect(alarms.send).toHaveBeenCalledOnce();
  });

  describe('When it is said where they can be heard', () => {
    /**
     * Reads what is under the timers.
     *
     * @returns the text; empty when there is none.
     */
    const limit = (): string =>
      [...element.querySelectorAll('section > :not([data-automation=timer])')].map(textOf).join(' ');

    it('Then nothing is said when it is everywhere', () => {
      expect.assertions(1);

      open(SAMPLE_TIMER);

      expect(limit()).toBe('');
    });

    it('Then the person can have them ring with the app closed too, and sees it being done', async () => {
      expect.assertions(4);
      notifications.allow.mockImplementation(() => {
        notifications.state.set('starting');
        return Promise.resolve();
      });
      notifications.state.set('ask');
      open(SAMPLE_TIMER);
      const button = find(element, '[data-automation=allow]');

      expect(limit()).toBe('Fallo suonare anche ad app chiusa');

      button.focus();
      button.click();
      fixture.detectChanges();
      await fixture.whenStable();

      expect(notifications.allow).toHaveBeenCalledOnce();
      expect(limit()).toBe('Sto attivando l’avviso…');
      expect(document.activeElement).toBe(element);
    });

    it('Then a browser with no notifications says that the app has to be open', () => {
      expect.assertions(1);
      notifications.state.set('off');

      open(SAMPLE_TIMER);

      expect(limit()).toBe('Suona solo con l’app aperta.');
    });

    it('Then so does an api that does not know them, and says why', () => {
      expect.assertions(1);
      alarms.problem.set('offline');

      open(SAMPLE_TIMER);

      expect(limit()).toBe('Per ora suona solo con l’app aperta: non arrivo al server.');
    });

    it('Then nothing is said when Home Assistant has them, whatever the notifications of the app are', () => {
      expect.assertions(1);
      home.answer.set('taken');
      notifications.state.set('ask');
      alarms.problem.set('offline');

      open(SAMPLE_TIMER);

      expect(limit()).toBe('');
    });

    it('Then a change that the api does not know is said all the same: it rings at the time of before', () => {
      expect.assertions(1);
      home.answer.set('taken');
      alarms.unknown.set('offline');

      open(SAMPLE_TIMER);

      expect(limit()).toBe('Per ora suona solo con l’app aperta: non arrivo al server.');
    });

    it.each<[AlertState, string]>([
      ['on', 'Home Assistant non risponde: ci pensa l’app.'],
      ['ask', 'Home Assistant non risponde: ci pensa l’app. Fallo suonare anche ad app chiusa'],
      ['off', 'Home Assistant non risponde: ci pensa l’app. Suona solo con l’app aperta.'],
    ])('Then when it did not take the last one the app rings: with the notifications %s', (state, text) => {
      expect.assertions(1);
      home.answer.set('no_answer');
      notifications.state.set(state);

      open(SAMPLE_TIMER);

      expect(limit()).toBe(text);
    });

    it('Then one that rings on the iPhone says so while it goes, and the app has nothing to say of itself', async () => {
      expect.assertions(6);
      useFakePhone();
      localStorage.setItem(CONSTANTS.PHONE_TIMER.STORAGE_KEY, 'on');
      home.answer.set('no_answer');
      notifications.state.set('off');
      open(TIMER_ON_PHONE, { ...ENDED_TIMER, onPhone: true });

      expect(rows()).toEqual([
        `8:00 suona l’iPhone ${TIMER_NAME} +1`,
        'Finito da 2 min Melt the butter · Lemon pasta +1',
      ]);
      expect(limit()).toBe('');

      document.body.click();

      expect(chime.unlock).not.toHaveBeenCalled();

      await press(`Metti in pausa, ${TIMER_NAME}`);

      expect(chime.unlock).toHaveBeenCalledOnce();
      expect(rows()[0]).toBe(`8:00 in pausa ${TIMER_NAME} +1`);
      expect(limit()).toBe('Home Assistant non risponde: ci pensa l’app. Suona solo con l’app aperta.');
    });

    it('Then nothing is said once they have all ended', () => {
      expect.assertions(1);
      notifications.state.set('off');
      home.answer.set('no_answer');

      open(ENDED_TIMER);

      expect(limit()).toBe('');
    });
  });

  it('Then the api is asked nothing by the bar itself', () => {
    expect.assertions(1);

    open(SAMPLE_TIMER);

    expect(TestBed.inject(HttpTestingController).match(() => true)).toHaveLength(0);
  });
});
