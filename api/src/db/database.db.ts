import { fileURLToPath } from 'node:url';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';
import { CONSTANTS } from '@constants';
import type { Database, DatabaseOptions } from '@models';
import { relations } from './relations.db.ts';

/**
 * Opens the database: a pool of connections, which opens the first one at the first query.
 *
 * Golden example of the db module: Drizzle and pg stay inside db/ and the repositories, so moving from one release
 * candidate to the next touches few files (ADR 0005).
 *
 * @param options - where the database is, who hears about broken idle connections, and how long a query may wait.
 * @returns the database, for `initDeps()`.
 */
export function createDatabase({
  url,
  onIdleError,
  queryTimeoutMs = CONSTANTS.DATABASE.QUERY_TIMEOUT_MS,
}: DatabaseOptions): Database {
  const pool = new pg.Pool({
    connectionString: url,
    max: CONSTANTS.DATABASE.POOL_SIZE,
    connectionTimeoutMillis: CONSTANTS.DATABASE.CONNECT_TIMEOUT_MS,
    statement_timeout: CONSTANTS.DATABASE.STATEMENT_TIMEOUT_MS,
    query_timeout: queryTimeoutMs,
    application_name: 'menu-api',
  });
  // The pool passes the broken client too, whose settings hold the password: only the error goes on.
  pool.on('error', error => {
    onIdleError(error);
  });
  return drizzle({ client: pool, relations });
}

/**
 * Applies the migrations the database does not have yet, before the api serves a request. Drizzle applies them in
 * order and in one transaction: when one fails, none is applied, and the error stops the startup.
 *
 * @param database - the database to migrate.
 * @param migrationsFolder - where the migrations are: next to this file, in src/ when the tests run, copied into dist/
 * by the build. Only a spec passes another folder.
 */
export async function migrateDatabase(
  database: Database,
  migrationsFolder = fileURLToPath(new URL('migrations', import.meta.url)),
): Promise<void> {
  await migrate(database, { migrationsFolder });
}

/**
 * Closes every connection of the pool, after the open queries end: the last step of a shutdown.
 *
 * @param database - the database to close.
 */
export async function closeDatabase(database: Database): Promise<void> {
  await database.$client.end();
}
