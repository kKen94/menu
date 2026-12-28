import { describe, expect, it } from 'vitest';
import { outcomeDayOf, outcomeRowOf, ratingLabelsOf } from '@helpers';
import { SUNDAY } from '../mocks/day.mock';
import { SAMPLE_SUMMARY } from '../mocks/recipe.mock';

describe('Given how a recipe turned out', () => {
  it('Then the pages show it with its day in words', () => {
    expect.assertions(1);

    expect(outcomeRowOf({ day: '2026-12-26', rating: 'ok', note: 'Less salt' }, SUNDAY)).toEqual({
      day: '2026-12-26',
      label: 'ieri',
      rating: 'ok',
      note: 'Less salt',
    });
  });

  it('Then a line of text has a word for the last time, and none before there is one', () => {
    expect.assertions(2);

    expect(ratingLabelsOf({ ...SAMPLE_SUMMARY, lastOutcome: { day: SUNDAY, rating: 'redo' } })).toEqual(['Da rifare']);
    expect(ratingLabelsOf(SAMPLE_SUMMARY)).toEqual([]);
  });
});

describe('Given the day in the address of a recipe', () => {
  it.each<[string, unknown, string]>([
    ['a day that has been', '2026-12-20', '2026-12-20'],
    ['today', SUNDAY, SUNDAY],
    ['a day still to come', '2026-12-28', SUNDAY],
    ['a day there is not', '2026-02-30', SUNDAY],
    ['nothing', undefined, SUNDAY],
    ['two of them', ['2026-12-20', '2026-12-21'], SUNDAY],
  ])('Then with %s the page begins with the right one', (_case, value, day) => {
    expect.assertions(1);

    expect(outcomeDayOf(value, SUNDAY)).toBe(day);
  });
});
