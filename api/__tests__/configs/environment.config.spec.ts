import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { loadEnvironment } from '@configs';
import { ENVIRONMENT } from '../mocks/environment.mock.ts';
import { TOKEN } from '../mocks/secret.mock.ts';

describe('Given the environment variables the api reads', () => {
  // Written before the cases are collected, since some of them name its files.
  const folder = mkdtempSync(join(tmpdir(), 'menu-env-spec-'));
  const valid = { ...ENVIRONMENT, MENU_MCP_TOKEN_FILE: tokenFile('valid', `${TOKEN}\n`) };

  /**
   * Writes a token's file.
   *
   * @param name - the file's name.
   * @param text - what it holds.
   * @returns its path.
   */
  function tokenFile(name: string, text: string): string {
    const path = join(folder, name);
    writeFileSync(path, text);
    return path;
  }

  afterAll(() => {
    rmSync(folder, { recursive: true, force: true });
  });

  describe('When all of them are valid', () => {
    it('Then they become the typed configuration, with the port as a number', () => {
      expect.assertions(1);

      expect(loadEnvironment({ ...valid })).toEqual({
        nodeEnv: 'production',
        port: 8080,
        logLevel: 'warn',
        appVersion: '1.4.0',
        databaseUrl: 'postgres://menu@db:5432/menu',
        clientDir: '/app/client',
        mcpToken: TOKEN,
      });
    });

    it('Then a postgresql:// address is accepted too', () => {
      expect.assertions(1);

      expect(loadEnvironment({ ...valid, MENU_DATABASE_URL: 'postgresql://menu@db/menu' }).databaseUrl).toBe(
        'postgresql://menu@db/menu',
      );
    });

    it('Then the variables the api does not read are ignored', () => {
      expect.assertions(1);

      expect(loadEnvironment({ ...valid, HOME: '/home/someone', PATH: '/usr/bin' })).toEqual(loadEnvironment(valid));
    });
  });

  describe('When the client’s folder is left out outside production', () => {
    it.each(['development', 'test'])('Then NODE_ENV=%s starts without it, serving only the api', nodeEnv => {
      expect.assertions(1);

      expect(loadEnvironment({ ...valid, NODE_ENV: nodeEnv, MENU_CLIENT_DIR: undefined }).clientDir).toBeUndefined();
    });
  });

  describe('When the MCP token’s file is left out outside production', () => {
    it.each(['development', 'test'])('Then NODE_ENV=%s starts without it, with /mcp off', nodeEnv => {
      expect.assertions(1);

      expect(loadEnvironment({ ...valid, NODE_ENV: nodeEnv, MENU_MCP_TOKEN_FILE: undefined }).mcpToken).toBeUndefined();
    });
  });

  describe('When the MCP token’s file holds a bearer token of 32 characters or more', () => {
    it.each([
      ['the shortest', 'x'.repeat(32), 'x'.repeat(32)],
      ['hexadecimal, as openssl rand -hex 32 writes it', `${'a1'.repeat(32)}\n`, 'a1'.repeat(32)],
      ['base64 with its padding', `${'Ab+/'.repeat(8)}==`, `${'Ab+/'.repeat(8)}==`],
      ['base64url', `${'Ab-_'.repeat(8)}.~`, `${'Ab-_'.repeat(8)}.~`],
      ['written on Windows', `${'x'.repeat(32)}\r\n`, 'x'.repeat(32)],
      ['with blank lines after it', `${'x'.repeat(32)}\n\n\n`, 'x'.repeat(32)],
    ])('Then %s is the token, without the line breaks after it', (label, text, token) => {
      expect.assertions(1);

      expect(loadEnvironment({ ...valid, MENU_MCP_TOKEN_FILE: tokenFile(label, text) }).mcpToken).toBe(token);
    });
  });

  describe('When one is missing', () => {
    it.each(Object.keys(valid))('Then the api does not start, and the error names %s', key => {
      expect.assertions(2);
      const source = { ...valid, [key]: undefined };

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
      ['MENU_MCP_TOKEN_FILE', ''],
      ['MENU_MCP_TOKEN_FILE', '   '],
      ['MENU_MCP_TOKEN_FILE', join(folder, 'missing')],
      ['MENU_MCP_TOKEN_FILE', folder],
    ])('Then %s=%j stops the start, and the error names it', (key, value) => {
      expect.assertions(1);

      expect(() => loadEnvironment({ ...valid, [key]: value })).toThrow(`at ${key}`);
    });
  });

  describe('When MENU_DATABASE_URL is wrong and holds a password', () => {
    it('Then the error names the variable, and never shows the password', () => {
      expect.assertions(2);

      const message = ((): string => {
        try {
          // A made-up password, which the scanner would report: the test needs one in the address.
          // secretlint-disable-next-line
          loadEnvironment({ ...valid, MENU_DATABASE_URL: 'mysql://menu:not-for-the-log@db/menu' });
          return 'no error';
        } catch (error: unknown) {
          return error instanceof Error ? error.message : String(error);
        }
      })();

      expect(message).toContain('at MENU_DATABASE_URL');
      expect(message).not.toContain('not-for-the-log');
    });
  });

  describe('When the MCP token’s file holds no valid token', () => {
    it.each([
      ['empty', ''],
      ['only a line break', '\n'],
      ['31 characters', 'x'.repeat(31)],
      ['a space after the token', `${'x'.repeat(32)} `],
      ['a space inside the token', `${'x'.repeat(16)} ${'x'.repeat(16)}`],
      ['two tokens on two lines', `${'x'.repeat(32)}\n${'y'.repeat(32)}`],
      ['a character after the padding', `${'x'.repeat(32)}=x`],
      ['a quote', `${'x'.repeat(32)}"`],
    ])('Then a file with %s stops the start, and the error names the variable and the file', (label, text) => {
      expect.assertions(2);
      const path = tokenFile(label, text);

      expect(() => loadEnvironment({ ...valid, MENU_MCP_TOKEN_FILE: path })).toThrow('at MENU_MCP_TOKEN_FILE');
      expect(() => loadEnvironment({ ...valid, MENU_MCP_TOKEN_FILE: path })).toThrow(`The token's file ${path} must`);
    });

    it('Then the error never shows what the file holds', () => {
      expect.assertions(2);
      const path = tokenFile('wrong', 'not-for-the-log, with a comma and spaces');

      const message = ((): string => {
        try {
          loadEnvironment({ ...valid, MENU_MCP_TOKEN_FILE: path });
          return 'no error';
        } catch (error: unknown) {
          return error instanceof Error ? error.message : String(error);
        }
      })();

      expect(message).toContain('at MENU_MCP_TOKEN_FILE');
      expect(message).not.toContain('not-for-the-log');
    });
  });

  describe('When the MCP token’s file cannot be read', () => {
    it.each([
      ['it does not exist', 'missing', 'ENOENT'],
      ['it is a folder', '', 'EISDIR'],
    ])('Then the start stops when %s, and the error names the file and why', (_label, name, code) => {
      expect.assertions(1);
      const path = join(folder, name);

      expect(() => loadEnvironment({ ...valid, MENU_MCP_TOKEN_FILE: path })).toThrow(
        `The token's file ${path} cannot be read (${code})`,
      );
    });
  });
});
