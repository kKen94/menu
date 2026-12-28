import { describe, expect, it } from 'vitest';
import { outcomeProblems } from '@helpers';
import type { Outcome } from '@models';
import { TODAY } from '../mocks/day.mock.ts';
import { sampleOutcome } from '../support/sample-outcome.ts';

describe('Given the rules on how a recipe is said to have turned out', () => {
  describe('When it follows them', () => {
    it.each<[string, Outcome]>([
      ['today', sampleOutcome({ day: TODAY })],
      ['a day of another year', sampleOutcome({ day: '2025-12-31' })],
      ['no note', sampleOutcome({ note: null })],
    ])('Then %s passes', (_case, outcome) => {
      expect.assertions(1);

      expect(outcomeProblems(outcome, TODAY)).toEqual([]);
    });
  });

  describe('When it does not', () => {
    it.each<[string, Outcome, string[]]>([
      [
        'tomorrow',
        sampleOutcome({ day: '2026-12-28' }),
        ['day is 2026-12-28, which is still to come: today is 2026-12-27'],
      ],
      [
        'what is not a day, which is not still to come either',
        sampleOutcome({ day: 'yesterday' }),
        ['day is not a day: write it as year, month and day, such as "2026-12-28"'],
      ],
      ['a blank note', sampleOutcome({ note: ' ' }), ['note is blank: write it, or leave it out']],
      [
        'a day and a note that are both wrong',
        sampleOutcome({ day: '2026-02-30', note: '' }),
        [
          'day is not a day: write it as year, month and day, such as "2026-12-28"',
          'note is blank: write it, or leave it out',
        ],
      ],
    ])('Then %s is a problem', (_case, outcome, problems) => {
      expect.assertions(1);

      expect(outcomeProblems(outcome, TODAY).map(({ field, problem }) => `${field} ${problem}`)).toEqual(problems);
    });
  });
});
