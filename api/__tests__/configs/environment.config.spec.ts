import { describe, expect, it } from 'vitest';
import { loadEnvironment } from '@configs';

/** A complete, valid set of the variables the api reads. */
const VALID = {
  NODE_ENV: 'production',
  PORT: '8080',
  LOG_LEVEL: 'warn',
  APP_VERSION: '1.4.0',
  MENU_DATABASE_URL: 'postgres://menu@db:5432/menu',
  MENU_CLIENT_DIR: '/app/client',
} as const;

describe('Given the environment variables the api reads', () => {
  describe('When all of them are valid', () => {
    it('Then they become the typed configuration, with the port as a number', () => {
      expect.assertions(1);

      expect(loadEnvironment({ ...VALID })).toEqual({
        nodeEnv: 'production',
        port: 8080,
        logLevel: 'warn',
        appVersion: '1.4.0',
        databaseUrl: 'postgres://menu@db:5432/menu',
        clientDir: '/app/client',
      });
    });

    it('Then a postgresql:// address is accepted too', () => {
      expect.assertions(1);

      expect(loadEnvironment({ ...VALID, MENU_DATABASE_URL: 'postgresql://menu@db/menu' }).databaseUrl).toBe(
        'postgresql://menu@db/menu',
      );
    });

    it('Then the variables the api does not read are ignored', () => {
      expect.assertions(1);

      expect(loadEnvironment({ ...VALID, HOME: '/home/someone', PATH: '/usr/bin' })).toEqual(loadEnvironment(VALID));
    });
  });

  describe('When the client’s folder is left out outside production', () => {
    it.each(['development', 'test'])('Then NODE_ENV=%s starts without it, serving only the api', nodeEnv => {
      expect.assertions(1);

      expect(loadEnvironment({ ...VALID, NODE_ENV: nodeEnv, MENU_CLIENT_DIR: undefined }).clientDir).toBeUndefined();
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
      ['MENU_DATABASE_URL', 'db:5432/menu'],
      ['MENU_DATABASE_URL', 'mysql://menu@db/menu'],
      ['MENU_DATABASE_URL', 'xpostgres://menu@db/menu'],
      ['MENU_DATABASE_URL', 'postgresqlx://menu@db/menu'],
      ['MENU_CLIENT_DIR', ''],
      ['MENU_CLIENT_DIR', '   '],
    ])('Then %s=%j stops the start, and the error names it', (key, value) => {
      expect.assertions(1);

      expect(() => loadEnvironment({ ...VALID, [key]: value })).toThrow(`at ${key}`);
    });
  });

  describe('When MENU_DATABASE_URL is wrong and holds a password', () => {
    it('Then the error names the variable, and never shows the password', () => {
      expect.assertions(2);

      const message = ((): string => {
        try {
          // A made-up password, which the scanner would report: the test needs one in the address.
          // secretlint-disable-next-line
          loadEnvironment({ ...VALID, MENU_DATABASE_URL: 'mysql://menu:not-for-the-log@db/menu' });
          return 'no error';
        } catch (error: unknown) {
          return error instanceof Error ? error.message : String(error);
        }
      })();

      expect(message).toContain('at MENU_DATABASE_URL');
      expect(message).not.toContain('not-for-the-log');
    });
  });
});
