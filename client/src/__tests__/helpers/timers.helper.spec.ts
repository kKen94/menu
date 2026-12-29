import { describe, expect, it } from 'vitest';
import { isRinging, isToBeHeard, recentTimersOf, stepLabelOf, timeLeftOf, timerLineOf, timersOf } from '@helpers';
import { MINUTE, NOON } from '../mocks/day.mock';
import { SAMPLE_TIMER, TIMER_ON_PHONE } from '../mocks/timer.mock';

describe('Given a timer', () => {
  it('Then the time left comes from the clock, and stays what it was while it is paused', () => {
    expect.assertions(3);

    expect(timeLeftOf(SAMPLE_TIMER, NOON)).toBe(480_000);
    expect(timeLeftOf(SAMPLE_TIMER, SAMPLE_TIMER.endsAt + 1)).toBe(-1);
    expect(timeLeftOf({ ...SAMPLE_TIMER, pausedAt: NOON + MINUTE }, SAMPLE_TIMER.endsAt)).toBe(420_000);
  });

  it.each([
    ['a moment before it ends', -1, false],
    ['as it ends', 0, true],
    ['nearly five minutes later', 5 * MINUTE - 1, true],
    ['five minutes later', 5 * MINUTE, false],
  ])('Then %s it rings, or not', (_case, late, rings) => {
    expect.assertions(1);

    expect(isRinging(SAMPLE_TIMER, SAMPLE_TIMER.endsAt + late)).toBe(rings);
  });

  it('Then a paused one never rings', () => {
    expect.assertions(1);

    expect(isRinging({ ...SAMPLE_TIMER, pausedAt: NOON }, SAMPLE_TIMER.endsAt)).toBe(false);
  });

  it('Then one that the iPhone has does not ring here, nor is it to be heard', () => {
    expect.assertions(2);

    expect(isRinging(TIMER_ON_PHONE, TIMER_ON_PHONE.endsAt)).toBe(false);
    expect(isToBeHeard(TIMER_ON_PHONE, NOON)).toBe(false);
  });

  it.each([
    ['while it goes on', SAMPLE_TIMER, NOON, true],
    ['while it rings', SAMPLE_TIMER, SAMPLE_TIMER.endsAt + 5 * MINUTE - 1, true],
    ['once it has rung', SAMPLE_TIMER, SAMPLE_TIMER.endsAt + 5 * MINUTE, false],
    ['while it is paused', { ...SAMPLE_TIMER, pausedAt: NOON }, NOON, false],
  ])('Then %s it is still to be heard, or not', (_case, timer, now, expected) => {
    expect.assertions(1);

    expect(isToBeHeard(timer, now)).toBe(expected);
  });

  it.each([
    [480_000, '8:00'],
    [479_001, '8:00'],
    [479_000, '7:59'],
    [1, '0:01'],
    [3_600_000, '1:00:00'],
    [3_905_000, '1:05:05'],
    [0, 'Finito'],
    [-59_999, 'Finito'],
    [-60_000, 'Finito da 1 min'],
    [-3_900_000, 'Finito da 1 h 5 min'],
  ])('Then with %d milliseconds left it says %s', (left, label) => {
    expect.assertions(1);

    expect(timerLineOf(SAMPLE_TIMER, SAMPLE_TIMER.endsAt - left).left).toBe(label);
  });

  it('Then it is named after its step and its recipe, and says whether it goes on, and who rings', () => {
    expect.assertions(4);

    expect(timerLineOf(SAMPLE_TIMER, NOON)).toEqual({
      id: SAMPLE_TIMER.id,
      recipeId: 'lemon-pasta',
      step: 1,
      label: 'Boil the pasta · Lemon pasta',
      left: '8:00',
      state: 'running',
      onPhone: false,
    });
    expect(timerLineOf({ ...SAMPLE_TIMER, pausedAt: NOON }, SAMPLE_TIMER.endsAt).state).toBe('paused');
    expect(timerLineOf(SAMPLE_TIMER, SAMPLE_TIMER.endsAt).state).toBe('ended');
    expect(timerLineOf(TIMER_ON_PHONE, NOON).onPhone).toBe(true);
  });
});

describe('Given what a step says', () => {
  it.each([
    ['its first sentence', 'Stir the sauce. Then the wine.', 'Stir the sauce'],
    ['the whole of a step with no full stop', 'Stir the sauce', 'Stir the sauce'],
    ['its first line', 'Stir the sauce\nThen the wine', 'Stir the sauce'],
    ['the next one, when the first is the heat', 'Fuoco medio. Il soffritto, mescolando.', 'Il soffritto, mescolando'],
    ['the first, when there is no other', 'I pomodorini.', 'I pomodorini'],
    [
      'as much of a long one as fits, up to a word',
      'Porta a bollore l’acqua salata della pasta, butta i broccoli e abbassa.',
      'Porta a bollore l’acqua salata della pasta, butta i…',
    ],
  ])('Then its timer is named after %s', (_case, text, label) => {
    expect.assertions(1);

    expect(stepLabelOf(text)).toBe(label);
  });
});

describe('Given timers from some time ago', () => {
  it('Then the ones that ended, or were paused, twelve hours ago go', () => {
    expect.assertions(1);
    const now = SAMPLE_TIMER.endsAt + 12 * 60 * MINUTE;
    const later = { ...SAMPLE_TIMER, endsAt: SAMPLE_TIMER.endsAt + 1 };
    const paused = { ...SAMPLE_TIMER, endsAt: now + MINUTE, pausedAt: SAMPLE_TIMER.endsAt };
    const longOne = { ...SAMPLE_TIMER, endsAt: now + MINUTE };

    expect(recentTimersOf([SAMPLE_TIMER, later, paused, longOne], now)).toEqual([later, longOne]);
  });
});

describe('Given what the browser kept of the timers', () => {
  it('Then what the app wrote is read back', () => {
    expect.assertions(1);
    const kept = [SAMPLE_TIMER, { ...SAMPLE_TIMER, pausedAt: NOON }, TIMER_ON_PHONE];

    expect(timersOf(JSON.stringify(kept))).toEqual(kept);
  });

  it('Then one of an older release, which does not say who rings, rings here', () => {
    expect.assertions(1);

    expect(timersOf(JSON.stringify([{ ...SAMPLE_TIMER, onPhone: undefined }]))).toEqual([SAMPLE_TIMER]);
  });

  it.each([
    ['nothing', null],
    ['a text that is not JSON', '[{'],
    ['a value that is not a list', '{"id":"1"}'],
    ['timers that are not objects', '[1,null]'],
    ['a timer with no name', JSON.stringify([{ ...SAMPLE_TIMER, label: undefined }])],
    ['a timer that does not say when it ends', JSON.stringify([{ ...SAMPLE_TIMER, endsAt: 'soon' }])],
    ['a timer that does not say if it is paused', JSON.stringify([{ ...SAMPLE_TIMER, pausedAt: undefined }])],
    ['a timer paused at no time', JSON.stringify([{ ...SAMPLE_TIMER, pausedAt: true }])],
    ['a timer that is somewhere else', JSON.stringify([{ ...SAMPLE_TIMER, onPhone: 'maybe' }])],
  ])('Then %s counts as nothing kept', (_case, saved) => {
    expect.assertions(1);

    expect(timersOf(saved)).toEqual([]);
  });
});
