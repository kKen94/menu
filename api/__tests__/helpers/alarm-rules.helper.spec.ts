import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { alarmIdProblems, alarmProblems } from '@helpers';
import type { NewAlarm } from '@models';
import { sampleNewAlarm } from '../support/sample-alarm.ts';

describe('Given the rules on the alarm of a timer', () => {
  describe('When it follows them', () => {
    it.each<[string, NewAlarm]>([
      ['one of ten minutes', sampleNewAlarm()],
      ['one of a second', sampleNewAlarm({ seconds: 1 })],
      ['one of a week', sampleNewAlarm({ seconds: 604_800 })],
      ['the longest words', sampleNewAlarm({ title: 'a'.repeat(100), body: 'b'.repeat(300) })],
      [
        'the longest words while it runs',
        sampleNewAlarm({ runningTitle: 'a'.repeat(100), runningBody: 'b'.repeat(300) }),
      ],
      ['the first page of the app', sampleNewAlarm({ path: '/' })],
      ['a page with a query', sampleNewAlarm({ path: '/ricette?cerca=soup' })],
    ])('Then %s passes', (_case, alarm) => {
      expect.assertions(1);

      expect(alarmProblems(alarm)).toEqual([]);
    });

    it('Then an id the browser makes passes', () => {
      expect.assertions(1);

      expect(alarmIdProblems(randomUUID())).toEqual([]);
    });
  });

  describe('When it does not', () => {
    it.each<[string, NewAlarm, string[]]>([
      [
        'one that rings now',
        sampleNewAlarm({ seconds: 0 }),
        ['seconds is 0: the time an alarm waits goes from 1 to 604800, in whole numbers'],
      ],
      [
        'one that rings in more than a week',
        sampleNewAlarm({ seconds: 604_801 }),
        ['seconds is 604801: the time an alarm waits goes from 1 to 604800, in whole numbers'],
      ],
      [
        'blank words',
        sampleNewAlarm({ title: ' ', body: '' }),
        ['title is blank: write it, or leave it out', 'body is blank: write it, or leave it out'],
      ],
      [
        'words that are too long',
        sampleNewAlarm({ title: 'a'.repeat(101), body: 'b'.repeat(301), path: `/${'c'.repeat(200)}` }),
        [
          'title has 101 characters: it can have 100 at most',
          'body has 301 characters: it can have 300 at most',
          'path has 201 characters: it can have 200 at most',
        ],
      ],
      [
        'blank words while it runs',
        sampleNewAlarm({ runningTitle: ' ', runningBody: '' }),
        ['runningTitle is blank: write it, or leave it out', 'runningBody is blank: write it, or leave it out'],
      ],
      [
        'words that are too long while it runs',
        sampleNewAlarm({ runningTitle: 'a'.repeat(101), runningBody: 'b'.repeat(301) }),
        [
          'runningTitle has 101 characters: it can have 100 at most',
          'runningBody has 301 characters: it can have 300 at most',
        ],
      ],
    ])('Then %s is a problem', (_case, alarm, problems) => {
      expect.assertions(1);

      expect(alarmProblems(alarm).map(({ field, problem }) => `${field} ${problem}`)).toEqual(problems);
    });

    it.each([
      ['another site', 'https://example.com/ricette'],
      ['another site without its scheme', '//example.com/ricette'],
      ['another site written with a backslash', '/\\example.com'],
      ['a path that does not start from the root', 'ricette/soup'],
      ['nothing', ''],
    ])('Then a notification that leads to %s is a problem', (_case, path) => {
      expect.assertions(1);

      expect(alarmProblems(sampleNewAlarm({ path }))).toEqual([
        { field: 'path', problem: 'is not a page of the app: it starts with one slash' },
      ]);
    });

    it.each([
      ['a number', '12'],
      ['one in capitals', '3F2B8C1E-5A47-4C0B-9D7E-2F6A1B0C9D8E'],
      ['one with something after', '3f2b8c1e-5a47-4c0b-9d7e-2f6a1b0c9d8e;'],
      ['nothing', ''],
    ])('Then %s is not an id', (_case, id) => {
      expect.assertions(1);

      expect(alarmIdProblems(id)).toEqual([{ field: 'id', problem: 'is not a UUID in lower case' }]);
    });
  });
});
