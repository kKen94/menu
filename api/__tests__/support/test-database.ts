import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { inject } from 'vitest';
import { closeDatabase, createDatabase } from '@db';
import type { Database } from '@models';

/** A database of one spec, on the test Postgres that `__tests__/setup/postgres.global.ts` starts. */
export interface TestDatabase {
  /** The database, ready for `initDeps()` or for a direct query. */
  database: Database;
  /** Its connection string. */
  url: string;
  /** Closes the database, if it is still open, and deletes it. */
  drop: () => Promise<void>;
}

/** What a spec may change about its database. */
export interface TestDatabaseOptions {
  /** `true` (the default): a copy of the migrated template. `false`: an empty database, as before the first start. */
  migrated?: boolean;
  /** Hears the breaks of idle connections; the default ignores them. */
  onIdleError?: (error: Error) => void;
}

/**
 * Runs one statement as the owner of the test Postgres, on a connection of its own.
 *
 * @param statement - the statement, with no value from outside the spec in it.
 */
async function asAdmin(statement: string): Promise<void> {
  const client = new pg.Client({ connectionString: inject('postgresAdminUrl') });
  await client.connect();
  try {
    await client.query(statement);
  } finally {
    await client.end();
  }
}

/**
 * Creates a database for one spec, with a name of its own, so specs that run in parallel never share data. Call it in
 * a `beforeAll` or in the test, and call `drop()` when done.
 *
 * @param options - whether the database is migrated, and who hears the breaks of idle connections.
 * @returns the database, with its connection string and the way to delete it.
 */
export async function createTestDatabase({
  migrated = true,
  onIdleError = (): undefined => undefined,
}: TestDatabaseOptions = {}): Promise<TestDatabase> {
  const name = `spec_${randomUUID().replaceAll('-', '')}`;
  await asAdmin(
    migrated ? `CREATE DATABASE ${name} TEMPLATE ${inject('postgresTemplate')}` : `CREATE DATABASE ${name}`,
  );
  const url = new URL(inject('postgresAdminUrl'));
  url.pathname = `/${name}`;
  const database = createDatabase({ url: url.href, onIdleError });
  return {
    database,
    url: url.href,
    drop: async (): Promise<void> => {
      if (!database.$client.ended) await closeDatabase(database);
      await asAdmin(`DROP DATABASE ${name} WITH (FORCE)`);
    },
  };
}
