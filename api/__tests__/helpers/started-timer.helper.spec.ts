import { describe, expect, it } from 'vitest';
import { startedTimerOf } from '@helpers';
import { TIMER_ID } from '../mocks/alarm.mock.ts';
import { sampleNewAlarm } from '../support/sample-alarm.ts';

describe('Given a timer that has just started', () => {
  const NOW = new Date('2026-12-27T12:00:00.900Z');
  const NOON = Date.UTC(2026, 11, 27, 12) / 1000;

  describe('When Home Assistant is to show it', () => {
    it('Then it is called as the page calls a timer that runs, from now to its end in whole seconds', () => {
      expect.assertions(1);
      const alarm = sampleNewAlarm({ seconds: 90, runningTitle: 'Soup', runningBody: 'Step 3: let it simmer' });

      expect(startedTimerOf(TIMER_ID, alarm, NOW)).toStrictEqual({
        event: 'timer_started',
        id: TIMER_ID,
        title: 'Soup',
        body: 'Step 3: let it simmer',
        path: '/ricette/soup',
        startedAt: NOON,
        endsAt: NOON + 90,
      });
    });

    it('Then without those words it says what its notification will', () => {
      expect.assertions(1);

      expect(startedTimerOf(TIMER_ID, sampleNewAlarm(), NOW)).toMatchObject({
        title: 'Timer: Soup',
        body: 'Let it simmer',
      });
    });
  });
});
