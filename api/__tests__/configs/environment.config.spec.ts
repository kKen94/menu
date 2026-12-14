import { describe, expect, it } from 'vitest';
import { loadEnvironment } from '@configs';

/** A complete, valid set of the variables the api reads. */
const VALID = { NODE_ENV: 'production', PORT: '8080', LOG_LEVEL: 'warn', APP_VERSION: '1.4.0' } as const;

describe('Given the environment variables the api reads', () => {
  describe('When all of them are valid', () => {
    it('Then they become the typed configuration, with the port as a number', () => {
      expect.assertions(1);

      expect(loadEnvironment({ ...VALID })).toEqual({
        nodeEnv: 'production',
        port: 8080,
        logLevel: 'warn',
        appVersion: '1.4.0',
      });
    });

    it('Then the variables the api does not read are ignored', () => {
      expect.assertions(1);

      expect(loadEnvironment({ ...VALID, HOME: '/home/someone', PATH: '/usr/bin' })).toEqual(loadEnvironment(VALID));
    });
  });

  describe('When one is missing', () => {
    it.each(Object.keys(VALID))('Then the api does not start, and the error names %s', key => {
      expect.assertions(2);
      const source = { ...VALID, [key]: undefined };

      expect(() => loadEnvironment(source)).toThrow('The environment is not valid, so the api does not start');
      expect(() => loadEnvironment(source)).toThrow(`at ${key}`);
    });
  });

  describe('When one has a wrong value', () => {
    it.each([
      ['PORT', 'abc'],
      ['PORT', '0'],
      ['PORT', '65536'],
      ['PORT', '80.5'],
      ['NODE_ENV', 'staging'],
      ['LOG_LEVEL', 'loud'],
      ['APP_VERSION', '   '],
    ])('Then %s=%j stops the start, and the error names it', (key, value) => {
      expect.assertions(1);

      expect(() => loadEnvironment({ ...VALID, [key]: value })).toThrow(`at ${key}`);
    });
  });
});
