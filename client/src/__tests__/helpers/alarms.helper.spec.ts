import { describe, expect, it } from 'vitest';
import { alarmChangeOf, alarmOf, knownAlarmsOf, stillToRingOf } from '@helpers';
import { NOON } from '../mocks/day.mock';
import { PAUSED_TIMER, SAMPLE_TIMER, TIMER_ON_PHONE } from '../mocks/timer.mock';

describe('Given the timers, and what the api knows of them', () => {
  it.each([
    ['nothing of one that is running', [SAMPLE_TIMER], {}, NOON, { id: SAMPLE_TIMER.id, timer: SAMPLE_TIMER }],
    [
      'another end of it',
      [SAMPLE_TIMER],
      { [SAMPLE_TIMER.id]: SAMPLE_TIMER.endsAt - 60_000 },
      NOON,
      { id: SAMPLE_TIMER.id, timer: SAMPLE_TIMER },
    ],
    ['one that is paused', [PAUSED_TIMER], { [SAMPLE_TIMER.id]: SAMPLE_TIMER.endsAt }, NOON, { id: SAMPLE_TIMER.id }],
    ['one that is gone', [], { [SAMPLE_TIMER.id]: SAMPLE_TIMER.endsAt }, NOON, { id: SAMPLE_TIMER.id }],
    [
      'one the iPhone rings for',
      [TIMER_ON_PHONE],
      { [SAMPLE_TIMER.id]: SAMPLE_TIMER.endsAt },
      NOON,
      { id: SAMPLE_TIMER.id },
    ],
  ])('Then it is told when it knows %s', (_case, timers, known, now, change) => {
    expect.assertions(1);

    expect(alarmChangeOf(timers, known, now)).toEqual(change);
  });

  it.each([
    ['no timer', [], {}, NOON],
    ['one it knows', [SAMPLE_TIMER], { [SAMPLE_TIMER.id]: SAMPLE_TIMER.endsAt }, NOON],
    ['a paused one it does not know', [PAUSED_TIMER], {}, NOON],
    ['one the iPhone rings for, which it does not know', [TIMER_ON_PHONE], {}, NOON],
    ['one that has ended', [SAMPLE_TIMER], {}, SAMPLE_TIMER.endsAt],
    ['one that rang, and then was stopped', [], { [SAMPLE_TIMER.id]: SAMPLE_TIMER.endsAt }, SAMPLE_TIMER.endsAt],
  ])('Then there is nothing to tell it for %s', (_case, timers, known, now) => {
    expect.assertions(1);

    expect(alarmChangeOf(timers, known, now)).toBeUndefined();
  });

  it('Then the alarms that have rung are left out', () => {
    expect.assertions(1);

    expect(stillToRingOf({ rung: NOON, next: NOON + 1 }, NOON)).toEqual({ next: NOON + 1 });
  });
});

describe('Given the alarm of a timer', () => {
  it('Then its notification says which step of which recipe, and leads to the steps; until then it is the recipe’s', () => {
    expect.assertions(1);

    expect(alarmOf(SAMPLE_TIMER, NOON)).toEqual({
      seconds: 480,
      title: 'Timer finito',
      body: 'Lemon pasta, passo 1: Boil the pasta',
      path: '/ricette/lemon-pasta?vista=passi',
      runningTitle: 'Lemon pasta',
      runningBody: 'Passo 1: Boil the pasta',
    });
  });

  it('Then it rings in a second at the least, and its words are as many as the api takes', () => {
    expect.assertions(4);
    const alarm = alarmOf(
      { ...SAMPLE_TIMER, recipeTitle: 'A'.repeat(400), label: 'b'.repeat(400) },
      SAMPLE_TIMER.endsAt - 100,
    );

    expect(alarm.seconds).toBe(1);
    expect(alarm.body).toHaveLength(300);
    expect(alarm.runningTitle).toHaveLength(100);
    expect(alarm.runningBody).toHaveLength(300);
  });
});

describe('Given what the browser kept of the alarms', () => {
  it('Then what the app wrote is read back', () => {
    expect.assertions(1);

    expect(knownAlarmsOf(JSON.stringify({ [SAMPLE_TIMER.id]: SAMPLE_TIMER.endsAt }))).toEqual({
      [SAMPLE_TIMER.id]: SAMPLE_TIMER.endsAt,
    });
  });

  it.each([
    ['nothing', null],
    ['a text that is not JSON', '{'],
    ['null', 'null'],
    ['a value that is not an object', '3'],
    ['a time that is not a number', '{"a":"noon"}'],
  ])('Then %s counts as nothing kept', (_case, saved) => {
    expect.assertions(1);

    expect(knownAlarmsOf(saved)).toEqual({});
  });
});
