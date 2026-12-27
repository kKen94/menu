import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addDays, dayProblems, mondayOf, todayInRome } from '@helpers';

// The tests run in Asia/Kolkata (vitest.config.ts), so a day read in the machine's zone would be a wrong one here.
describe('Given the days of the calendar', () => {
  describe('When the day it is now is asked', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'] });
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it.each([
      ['in the evening, when it is already the next day in Kolkata', '2026-12-14T20:00:00Z', '2026-12-14'],
      ['at 00:30 in Rome, when it is still the day before in UTC', '2026-12-13T23:30:00Z', '2026-12-14'],
      ['a minute before midnight in Rome', '2026-12-14T22:59:59Z', '2026-12-14'],
      ['at 00:30 on the night the clocks go forward', '2026-03-28T23:30:00Z', '2026-03-29'],
      ['at 23:59 on that day, which has 23 hours', '2026-03-29T21:59:00Z', '2026-03-29'],
      ['at midnight after it, already in summer time', '2026-03-29T22:00:00Z', '2026-03-30'],
      ['at 23:30 on the day the clocks go back, which has 25', '2026-10-25T22:30:00Z', '2026-10-25'],
    ])('Then %s, it is the day of Rome', (_when, instant, day) => {
      expect.assertions(1);
      vi.setSystemTime(instant);

      expect(todayInRome()).toBe(day);
    });
  });

  describe('When days are counted from one', () => {
    it.each([
      ['2026-12-28', 0, '2026-12-28'],
      ['2026-12-28', 7, '2027-01-04'],
      ['2026-03-28', 1, '2026-03-29'],
      ['2026-03-29', 1, '2026-03-30'],
      ['2026-10-25', 1, '2026-10-26'],
      ['2028-02-28', 1, '2028-02-29'],
      ['2027-03-01', -1, '2027-02-28'],
    ])('Then from %s, %i days later, it is %s', (day, days, expected) => {
      expect.assertions(1);

      expect(addDays(day, days)).toBe(expected);
    });
  });

  describe('When the week of a day is asked', () => {
    it.each([
      ['a Monday', '2026-12-28', '2026-12-28'],
      ['a Sunday, the last day of its week', '2027-01-03', '2026-12-28'],
      ['a Wednesday', '2026-12-30', '2026-12-28'],
      ['the Sunday the clocks go forward', '2026-03-29', '2026-03-23'],
    ])('Then of %s, it starts on its Monday', (_which, day, monday) => {
      expect.assertions(1);

      expect(mondayOf(day)).toBe(monday);
    });
  });

  describe('When a text is checked', () => {
    it.each(['2026-12-28', '2028-02-29', '2000-01-01', '2999-12-31'])('Then %s is a day', day => {
      expect.assertions(1);

      expect(dayProblems('from', day)).toEqual([]);
    });

    it.each([
      '2026-02-29',
      '2026-13-01',
      '2026-12-32',
      '28/12/2026',
      '2026-12-28T10:00:00Z',
      '20261228',
      '1999-12-31',
      '3000-01-01',
      '+012026-12-28',
      'tomorrow',
      ' 2026-12-28',
      '2026-12-28\n',
      '',
    ])('Then %j is not one, and the caller reads how to write it', text => {
      expect.assertions(1);

      expect(dayProblems('from', text)).toEqual([
        { field: 'from', problem: 'is not a day: write it as year, month and day, such as "2026-12-28"' },
      ]);
    });
  });
});
