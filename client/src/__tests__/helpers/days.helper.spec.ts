import { describe, expect, it } from 'vitest';
import { dayLabelOf, romeDayOf } from '@helpers';

describe('Given the days helper', () => {
  describe('When it reads the day in Rome at a moment', () => {
    it.each([
      ['the last second of a winter day', '2026-12-14T22:59:59Z', '2026-12-14'],
      ['midnight of a winter day', '2026-12-14T23:00:00Z', '2026-12-15'],
      ['the last second before the clocks go forward', '2026-03-28T22:59:59Z', '2026-03-28'],
      ['midnight of the day the clocks go forward', '2026-03-28T23:00:00Z', '2026-03-29'],
      ['the last second of a summer day', '2026-07-14T21:59:59Z', '2026-07-14'],
      ['midnight of a summer day', '2026-07-14T22:00:00Z', '2026-07-15'],
      ['midnight of the day the clocks go back', '2026-10-24T22:00:00Z', '2026-10-25'],
      ['the first moment of a new year', '2026-12-31T23:00:00Z', '2027-01-01'],
    ])('Then %s is its day in Rome', (_case, moment, day) => {
      expect.assertions(1);

      expect(romeDayOf(new Date(moment))).toBe(day);
    });
  });

  describe('When it writes a day for the pages', () => {
    it.each([
      ['2026-12-14', 'lunedì 14 dicembre'],
      ['2027-01-01', 'venerdì 1 gennaio'],
      ['2026-03-29', 'domenica 29 marzo'],
    ])('Then %s reads %s', (day, label) => {
      expect.assertions(1);

      expect(dayLabelOf(day)).toBe(label);
    });

    it.each([['14/12/2026'], ['2026-1-5'], ['2026-13-01'], ['2026-02-30'], ['']])('Then %j is refused', day => {
      expect.assertions(1);

      expect(() => dayLabelOf(day)).toThrow('Not a day written as YYYY-MM-DD');
    });
  });
});
