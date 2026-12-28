import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONSTANTS } from '@constants';
import { CLOCK } from '@helpers';
import { ChimeService, TimerService } from '@services';
import { NOON } from '../mocks/day.mock';
import { CHIME_NOTES, SAMPLE_TIMER } from '../mocks/timer.mock';
import { type FakeAudio, useFakeAudio } from '../support/fake-audio';

describe('Given the sound of the timers', () => {
  let audio: FakeAudio;
  let chime: ChimeService;
  let timers: TimerService;
  let now: number;

  /** Lets the app follow what just happened. */
  const settle = async (): Promise<void> => {
    TestBed.tick();
    await new Promise(resolve => setTimeout(resolve));
  };

  /** Lets the time of the timer run out. */
  const end = async (): Promise<void> => {
    now = SAMPLE_TIMER.endsAt;
    vi.advanceTimersByTime(CONSTANTS.TIMER.TICK_MS);
    await settle();
  };

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    localStorage.setItem(CONSTANTS.TIMERS_STORAGE_KEY, JSON.stringify([SAMPLE_TIMER]));
    now = NOON;
    audio = useFakeAudio();
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), { provide: CLOCK, useValue: (): Date => new Date(now) }],
    });
    chime = TestBed.inject(ChimeService);
    timers = TestBed.inject(TimerService);
    await settle();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('Then it plays when a timer ends, and again until somebody stops it', async () => {
    expect.assertions(4);
    chime.unlock();

    await settle();

    expect(audio.notes).toHaveLength(0);

    await end();

    expect(audio.notes).toHaveLength(CHIME_NOTES);

    vi.advanceTimersByTime(CONSTANTS.CHIME.EVERY_MS);
    await settle();

    expect(audio.notes).toHaveLength(2 * CHIME_NOTES);

    timers.stop(SAMPLE_TIMER.id);
    await settle();
    vi.advanceTimersByTime(10 * CONSTANTS.CHIME.EVERY_MS);
    await settle();

    expect(audio.notes).toHaveLength(2 * CHIME_NOTES);
  });

  it('Then before any press there is none, and the first press gives it back', async () => {
    expect.assertions(3);

    await end();

    expect(audio.contexts).toHaveLength(0);

    chime.unlock();
    chime.unlock();
    vi.advanceTimersByTime(CONSTANTS.CHIME.EVERY_MS);
    await settle();

    expect(audio.contexts).toHaveLength(1);
    expect(audio.notes).toHaveLength(CHIME_NOTES);
  });

  it('Then one the phone has put to sleep is woken, and plays the next time round', async () => {
    expect.assertions(3);
    chime.unlock();
    await settle();
    const [context] = audio.contexts;
    if (context) context.state = 'interrupted';

    await end();

    expect(context?.state).toBe('running');
    expect(audio.notes).toHaveLength(0);

    vi.advanceTimersByTime(CONSTANTS.CHIME.EVERY_MS);
    await settle();

    expect(audio.notes).toHaveLength(CHIME_NOTES);
  });

  it('Then one that waits for a press plays once after it, not all the times it could not', async () => {
    expect.assertions(2);
    chime.unlock();
    await settle();
    const [context] = audio.contexts;
    if (!context) return;
    const press = Promise.withResolvers<void>();
    context.state = 'interrupted';
    context.resume.mockReturnValue(press.promise);

    await end();
    vi.advanceTimersByTime(10 * CONSTANTS.CHIME.EVERY_MS);
    await settle();
    context.state = 'running';
    press.resolve();
    await settle();

    expect(audio.notes).toHaveLength(0);

    vi.advanceTimersByTime(CONSTANTS.CHIME.EVERY_MS);
    await settle();

    expect(audio.notes).toHaveLength(CHIME_NOTES);
  });

  it('Then one the phone does not wake stays silent', async () => {
    expect.assertions(1);
    chime.unlock();
    await settle();
    const [context] = audio.contexts;
    if (context) context.state = 'interrupted';
    context?.resume.mockRejectedValue(new DOMException('Not now.', 'InvalidStateError'));

    await end();
    vi.advanceTimersByTime(CONSTANTS.CHIME.EVERY_MS);
    await settle();

    expect(audio.notes).toHaveLength(0);
  });

  it('Then a phone in silent mode plays it as an alarm, and the music of the others comes back after', async () => {
    expect.assertions(3);
    const audioSession = { type: 'auto' };
    vi.stubGlobal('navigator', { audioSession });
    chime.unlock();
    await settle();

    expect(audioSession.type).toBe('auto');

    await end();

    expect(audioSession.type).toBe('playback');

    timers.stop(SAMPLE_TIMER.id);
    await settle();

    expect(audioSession.type).toBe('auto');
  });

  it('Then with no timer left the sound is put to sleep', async () => {
    expect.assertions(2);
    chime.unlock();
    await settle();

    expect(audio.contexts[0]?.suspend).not.toHaveBeenCalled();

    timers.stop(SAMPLE_TIMER.id);
    await settle();

    expect(audio.contexts[0]?.suspend).toHaveBeenCalledOnce();
  });

  it('Then a browser that has none changes nothing', async () => {
    expect.assertions(1);
    vi.unstubAllGlobals();

    chime.unlock();
    await end();

    expect(timers.ringing()).toBe(true);
  });
});
