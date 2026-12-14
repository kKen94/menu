import { cpSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { inspect } from 'node:util';
import { sql } from 'drizzle-orm';
import pg from 'pg';
import { describe, expect, it, vi } from 'vitest';
import { closeDatabase, createDatabase, migrateDatabase } from '@db';
import type { Database } from '@models';
import { startFreezableProxy } from '../support/freezable-proxy.ts';
import { createTestDatabase } from '../support/test-database.ts';

/** The migrations the build ships. */
const MIGRATIONS = resolve(import.meta.dirname, '../../src/db/migrations');

/**
 * @param database - the database to read.
 * @returns the names of the extensions installed in it.
 */
async function extensionsOf(database: Database): Promise<string[]> {
  const rows = await database.execute<{ name: string }>(sql`select extname as name from pg_extension`, 'objects');
  return rows.map(row => row.name).sort();
}

/**
 * @param database - the database to read.
 * @returns the migrations Drizzle recorded as applied, in the order it applied them.
 */
async function appliedMigrations(database: Database): Promise<string[]> {
  const rows = await database.execute<{ name: string }>(
    sql`select name from drizzle.__drizzle_migrations order by id`,
    'objects',
  );
  return rows.map(row => row.name);
}

/**
 * Copies the real migrations into a temporary folder and adds one that fails after a statement that works.
 *
 * @returns the folder: the caller deletes it.
 */
function migrationsEndingInAFailure(): string {
  const folder = mkdtempSync(join(tmpdir(), 'menu-migrations-'));
  cpSync(MIGRATIONS, folder, { recursive: true });
  mkdirSync(join(folder, '29991231235959_broken'));
  writeFileSync(
    join(folder, '29991231235959_broken', 'migration.sql'),
    'CREATE TABLE created_before_the_failure (id integer);\n--> statement-breakpoint\nSELECT * FROM a_missing_table;\n',
  );
  return folder;
}

// On a real Postgres, started once for the run by __tests__/setup/postgres.global.ts. Each test has a database of its
// own: the tests run in a random order.
describe('Given a database that has never been migrated, as at the first start', () => {
  describe('When the api applies the migrations, and on the next start applies them again', () => {
    it('Then the extensions are installed, and each migration is recorded once', async () => {
      expect.assertions(2);
      const { database, drop } = await createTestDatabase({ migrated: false });

      try {
        await migrateDatabase(database);
        await migrateDatabase(database);

        expect(await extensionsOf(database)).toEqual(expect.arrayContaining(['pg_trgm', 'vector']));
        expect(await appliedMigrations(database)).toEqual(readdirSync(MIGRATIONS).sort());
      } finally {
        await drop();
      }
    });
  });

  describe('When one of the migrations fails', () => {
    it('Then the start fails, and no migration is applied, not even the ones before the failure', async () => {
      expect.assertions(4);
      const folder = migrationsEndingInAFailure();
      const { database, drop } = await createTestDatabase({ migrated: false });

      try {
        await expect(migrateDatabase(database, folder)).rejects.toThrow('a_missing_table');

        expect(await extensionsOf(database)).not.toContain('vector');
        expect(await appliedMigrations(database)).toEqual([]);
        expect(
          await database.execute<{ found: string | null }>(
            sql`select to_regclass('public.created_before_the_failure')::text as found`,
            'objects',
          ),
        ).toEqual([{ found: null }]);
      } finally {
        await drop();
        rmSync(folder, { recursive: true, force: true });
      }
    });
  });
});

describe('Given a database the api opened', () => {
  describe('When a connection asks Postgres for its settings', () => {
    it('Then Postgres cancels a statement after 15 seconds, and knows the connection is the api’s', async () => {
      expect.assertions(2);
      const { database, drop } = await createTestDatabase();

      try {
        const settings = await database.execute<{ timeout: string; application: string }>(
          sql`select current_setting('statement_timeout') as timeout, current_setting('application_name') as application`,
          'objects',
        );

        expect(settings).toEqual([{ timeout: '15s', application: 'menu-api' }]);
        // The api stops waiting one second later, so Postgres normally cancels first, with an error that says why.
        expect(database.$client.options.query_timeout).toBe(16_000);
      } finally {
        await drop();
      }
    });
  });

  describe('When Postgres stops answering in the middle of the work, as when its container is paused', () => {
    it('Then a query fails once the query timeout passes, instead of waiting forever', async () => {
      expect.assertions(2);
      const { url, drop } = await createTestDatabase();
      const proxy = await startFreezableProxy(url);
      const database = createDatabase({ url: proxy.url, onIdleError: () => undefined, queryTimeoutMs: 300 });

      try {
        await database.execute(sql`select 1`);
        proxy.freeze();
        const started = performance.now();

        await expect(database.execute(sql`select 1`)).rejects.toMatchObject({
          cause: { message: 'Query read timeout' },
        });
        expect(performance.now() - started).toBeLessThan(3_000);
      } finally {
        await proxy.close();
        await closeDatabase(database);
        await drop();
      }
    });
  });

  describe('When a query with a value fails', () => {
    it('Then the error has the SQL but not the value, which the log must never hold', async () => {
      expect.assertions(2);
      const value = 'a-value-that-must-stay-out-of-the-log';
      const { database, drop } = await createTestDatabase();

      try {
        const error: unknown = await database
          .execute(sql`select ${value}::text from a_missing_table`)
          .catch((failure: unknown) => failure);

        expect(inspect(error, { depth: 10 })).toContain('a_missing_table');
        expect(inspect(error, { depth: 10 })).not.toContain(value);
      } finally {
        await drop();
      }
    });
  });

  describe('When a connection resting in the pool breaks, as when Postgres restarts', () => {
    it('Then the api hears about it once, and the next query opens a new connection', async () => {
      expect.assertions(2);
      const onIdleError = vi.fn<(error: Error) => void>();
      const { database, url, drop } = await createTestDatabase({ onIdleError });

      try {
        const [first] = await database.execute<{ pid: number }>(sql`select pg_backend_pid() as pid`, 'objects');
        const other = new pg.Client({ connectionString: url });
        await other.connect();
        await other.query('select pg_terminate_backend($1)', [first?.pid]);
        await other.end();
        await vi.waitFor(() => {
          if (onIdleError.mock.calls.length === 0) throw new Error('not heard yet');
        });

        expect(onIdleError.mock.calls).toEqual([[expect.objectContaining({ code: '57P01' })]]);
        await expect(database.execute(sql`select 1`)).resolves.toBeDefined();
      } finally {
        await drop();
      }
    });
  });

  describe('When the api closes it, at shutdown', () => {
    it('Then no connection stays open, and a later query fails', async () => {
      expect.assertions(2);
      const { database, drop } = await createTestDatabase();

      try {
        await database.execute(sql`select 1`);
        await closeDatabase(database);

        expect(database.$client.totalCount).toBe(0);
        await expect(database.execute(sql`select 1`)).rejects.toThrow();
      } finally {
        await drop();
      }
    });
  });
});
