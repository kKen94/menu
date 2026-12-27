import { describe, expect, it } from 'vitest';
import { addDays, dayLabelOf, isDay, mondayOf, romeDayOf, weekLabelOf } from '@helpers';
import { nearDayLabelOf, pastDayLabelOf, romeHourOf, shortDayLabelOf } from '../../app/helpers/days.helper';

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

  describe('When it reads the hour in Rome at a moment', () => {
    it.each([
      ['midnight of a winter day', '2026-12-14T23:00:00Z', 0],
      ['the last minute of a winter day', '2026-12-14T22:59:00Z', 23],
      ['a summer afternoon', '2026-07-14T13:00:00Z', 15],
    ])('Then %s is its hour in Rome', (_case, moment, hour) => {
      expect.assertions(1);

      expect(romeHourOf(new Date(moment))).toBe(hour);
    });
  });

  describe('When a text says it is a day', () => {
    it.each([
      ['2026-12-28', true],
      ['2028-02-29', true],
      ['2026-02-30', false],
      ['2026-13-01', false],
      ['2026-1-5', false],
      ['tomorrow', false],
      ['', false],
    ])('Then %j is one: %s', (text, isOne) => {
      expect.assertions(1);

      expect(isDay(text)).toBe(isOne);
    });
  });

  describe('When it counts days', () => {
    it.each([
      ['2026-12-28', 6, '2027-01-03'],
      ['2027-01-03', -6, '2026-12-28'],
      ['2026-03-28', 1, '2026-03-29'],
      ['2026-10-24', 2, '2026-10-26'],
      ['2026-12-28', 0, '2026-12-28'],
    ])('Then %s and %d days are %s', (day, days, other) => {
      expect.assertions(1);

      expect(addDays(day, days)).toBe(other);
    });

    it.each([
      ['a Monday', '2026-12-28', '2026-12-28'],
      ['a Sunday', '2027-01-03', '2026-12-28'],
      ['the day the clocks go forward', '2026-03-29', '2026-03-23'],
    ])('Then the week of %s starts on its Monday', (_case, day, monday) => {
      expect.assertions(1);

      expect(mondayOf(day)).toBe(monday);
    });
  });

  describe('When it writes a day in few words', () => {
    it.each([
      ['2026-12-28', 'Lun 28'],
      ['2027-01-01', 'Ven 1'],
    ])('Then %s reads %s in a column', (day, label) => {
      expect.assertions(1);

      expect(shortDayLabelOf(day)).toBe(label);
    });

    it.each([
      ['2026-12-30', 'ieri'],
      ['2026-12-31', 'oggi'],
      ['2027-01-01', 'domani'],
      ['2027-01-05', 'martedì'],
    ])('Then on 31 December %s reads %s', (day, label) => {
      expect.assertions(1);

      expect(nearDayLabelOf(day, '2026-12-31')).toBe(label);
    });

    it.each([
      ['2027-01-02', 'oggi'],
      ['2027-01-01', 'ieri'],
      ['2026-12-31', 'giovedì 31 dicembre 2026'],
      ['2026-01-02', 'venerdì 2 gennaio 2026'],
    ])('Then on 2 January 2027 a recipe made on %s was made %s', (day, label) => {
      expect.assertions(1);

      expect(pastDayLabelOf(day, '2027-01-02')).toBe(label);
    });

    it('Then a day of this year goes without its year', () => {
      expect.assertions(1);

      expect(pastDayLabelOf('2026-11-08', '2026-12-27')).toBe('domenica 8 novembre');
    });

    it.each([
      ['2026-12-21', '21–27 dicembre'],
      ['2026-12-28', '28 dicembre – 3 gennaio'],
      ['2027-01-04', '4–10 gennaio'],
    ])('Then the week of %s reads %s', (monday, label) => {
      expect.assertions(1);

      expect(weekLabelOf(monday)).toBe(label);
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
