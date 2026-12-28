import { stripVTControlCharacters } from 'node:util';
import { describe, expect, it } from 'vitest';
import { LOG_FORMATS, runInRequestContext } from '@helpers';
import { ISO_UTC } from '../support/patterns.ts';

type LogFormat = (typeof LOG_FORMATS)[keyof typeof LOG_FORMATS];

/**
 * Runs a log event through a format, as the logger does before writing it: the logger also stamps the level where the
 * colours read it. Winston keeps that level, and the finished line, under two symbols (triple-beam's LEVEL and
 * MESSAGE).
 *
 * @param format - one of LOG_FORMATS.
 * @param info - the event: level, message and fields.
 * @returns the line the logger would write.
 */
function lineOf(format: LogFormat, info: Parameters<LogFormat['transform']>[0]): string {
  const result = format.transform({ ...info, [Symbol.for('level')]: info.level });
  if (typeof result === 'boolean') throw new Error('The format dropped the event.');
  return String(result[Symbol.for('message')]);
}

describe('Given the JSON log format', () => {
  describe('When an event is logged while a request is served', () => {
    it('Then the line has the level, the message, a UTC timestamp and the request id', () => {
      expect.assertions(2);

      const line = runInRequestContext({ requestId: 'req-0001-abcd' }, () =>
        lineOf(LOG_FORMATS.json, { level: 'info', message: 'Recipe saved' }),
      );
      const parsed = JSON.parse(line) as Record<string, unknown>;

      expect(parsed).toMatchObject({ level: 'info', message: 'Recipe saved', requestId: 'req-0001-abcd' });
      expect(parsed['timestamp']).toMatch(ISO_UTC);
    });

    it('Then a request id the event already carries is kept', () => {
      expect.assertions(1);

      const line = runInRequestContext({ requestId: 'req-from-context' }, () =>
        lineOf(LOG_FORMATS.json, { level: 'warn', message: 'Refused', requestId: 'req-from-event' }),
      );

      expect(JSON.parse(line)).toMatchObject({ requestId: 'req-from-event' });
    });
  });

  describe('When an event is logged outside a request', () => {
    it('Then the line has no request id', () => {
      expect.assertions(1);

      expect(JSON.parse(lineOf(LOG_FORMATS.json, { level: 'info', message: 'Listening' }))).not.toHaveProperty(
        'requestId',
      );
    });
  });

  describe('When an error is logged', () => {
    it('Then the line keeps its message and its stack', () => {
      expect.assertions(2);

      const parsed = JSON.parse(lineOf(LOG_FORMATS.json, { level: 'error', message: new Error('Bring refused') })) as {
        message: string;
        stack: string;
      };

      expect(parsed.message).toBe('Bring refused');
      expect(parsed.stack).toMatch(/^Error: Bring refused\n\s+at .*log-formats\.helper\.spec\.ts/);
    });
  });
});

describe('Given the readable log format', () => {
  describe('When an event with fields is logged while a request is served', () => {
    it('Then the line has the time, the level, the message, then the fields', () => {
      expect.assertions(1);

      const line = runInRequestContext({ requestId: 'req-0001-abcd' }, () =>
        lineOf(LOG_FORMATS.pretty, { level: 'info', message: 'Recipe saved', recipeId: 7 }),
      );

      expect(stripVTControlCharacters(line)).toMatch(
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z info Recipe saved \{"recipeId":7,"requestId":"req-0001-abcd"\}$/,
      );
    });
  });

  describe('When an error is logged', () => {
    it('Then its stack follows on the next lines', () => {
      expect.assertions(1);

      const line = lineOf(LOG_FORMATS.pretty, { level: 'error', message: new Error('Bring refused') });

      expect(stripVTControlCharacters(line)).toMatch(/ error Bring refused\nError: Bring refused\n\s+at /);
    });
  });
});
