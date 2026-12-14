import { execFile } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { promisify } from 'node:util';
import { describe, expect, it } from 'vitest';
import { API_DIR } from './_helpers.ts';

/** drizzle-kit's command line, found the way Node finds the package, wherever npm installed it. */
const DRIZZLE_KIT = join(dirname(createRequire(join(API_DIR, 'package.json')).resolve('drizzle-kit')), 'bin.js');

/**
 * drizzle.config.ts with one setting changed, so each fixture goes through the same settings as the real checks: a
 * schema with one table more than the migrations, and a migrations folder with two migrations from the same parent.
 */
const ONE_MORE_TABLE = '__tests__/architecture/fixtures/one-more-table.config.ts';
const PARALLEL_MIGRATIONS = '__tests__/architecture/fixtures/parallel-migrations.config.ts';

/** What drizzle-kit prints with `--output json`. */
interface DrizzleKitResult {
  /** `no_changes`; `ok`, with the statements a new migration would have; or `error`. */
  status: string;
  statements?: { type: string }[];
  /** Why the check failed: `conflicts` when two migrations come from the same parent. */
  error?: { kind: string };
}

/**
 * Runs drizzle-kit in the api's folder, where drizzle.config.ts is. `generate --explain` is a dry run: it prints the
 * migration it would write, and writes nothing. A check that fails exits with 1, and prints its JSON all the same.
 *
 * @param args - the command and its flags.
 * @returns what drizzle-kit printed on stdout, read as JSON.
 */
async function drizzleKit(...args: string[]): Promise<DrizzleKitResult> {
  const { stdout } = await promisify(execFile)(process.execPath, [DRIZZLE_KIT, ...args, '--output', 'json'], {
    cwd: API_DIR,
  }).catch((error: unknown) => {
    if (error instanceof Error && 'stdout' in error && typeof error.stdout === 'string' && error.stdout !== '') {
      return { stdout: error.stdout };
    }
    throw error;
  });
  return JSON.parse(stdout) as DrizzleKitResult;
}

// ADR 0005: the migrations are generated from the schema, and this check fails when a change to the schema has no
// migration yet (run `npx drizzle-kit generate --name <what-changed>` in api/, then read the SQL it wrote).
describe('Given the schema and the migrations generated from it', () => {
  describe('When drizzle-kit compares them', () => {
    it('Then nothing is left to generate: every change to the schema has its migration', async () => {
      expect.assertions(1);

      await expect(drizzleKit('generate', '--explain')).resolves.toMatchObject({ status: 'no_changes' });
    });

    it('Then no two migrations conflict, as two branches that each added one would', async () => {
      expect.assertions(1);

      await expect(drizzleKit('check')).resolves.toMatchObject({ status: 'ok' });
    });
  });

  describe('When the schema has a table the migrations lack', () => {
    it('Then drizzle-kit reports the table, so the first check above can fail', async () => {
      expect.assertions(1);

      await expect(drizzleKit('generate', '--explain', '--config', ONE_MORE_TABLE)).resolves.toMatchObject({
        status: 'ok',
        statements: [{ type: 'create_table' }],
      });
    });
  });

  describe('When two migrations come from the same parent and change the same column', () => {
    it('Then drizzle-kit reports the conflict, so the second check above can fail', async () => {
      expect.assertions(1);

      await expect(drizzleKit('check', '--config', PARALLEL_MIGRATIONS)).resolves.toMatchObject({
        status: 'error',
        error: { kind: 'conflicts' },
      });
    });
  });
});
