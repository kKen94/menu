import { fileURLToPath } from 'node:url';
import { type NodePgDatabase, drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';
import { relations } from './relations.db.ts';

/** The database the api queries: Drizzle over a pool of connections, typed with the tables and their relations. */
export type Database = NodePgDatabase<typeof relations> & { $client: pg.Pool };

/** What the api needs to open the database. */
export interface DatabaseOptions {
  /** The connection string, `postgres://user:password@host:port/database`: it can hold a password, so it is never logged. */
  url: string;
  /**
   * Called when a connection resting in the pool breaks, for example because Postgres restarted. The pool replaces it
   * on the next query; without this listener the error would stop the process.
   */
  onIdleError: (error: Error) => void;
  /** How long a query waits for Postgres to answer, in milliseconds; only a spec changes it. */
  queryTimeoutMs?: number;
}

/** The generated migrations, next to this file: in src/ when the tests run, copied into dist/ by the build. */
const MIGRATIONS_FOLDER = fileURLToPath(new URL('migrations', import.meta.url));

/** At most this many open connections: one person uses the app, and Postgres reserves memory for each connection. */
const POOL_SIZE = 5;

/** How long a query waits for a free connection, or for a new one to open, before it fails. pg's default is forever. */
const CONNECT_TIMEOUT_MS = 5_000;

/**
 * How long Postgres lets one statement run before cancelling it, so a stuck query cannot hold a connection forever. It
 * holds for the migrations too, which on this app's tables take milliseconds.
 */
const STATEMENT_TIMEOUT_MS = 15_000;

/**
 * How long the api waits for Postgres to answer a query. One second more than the statement timeout, so Postgres
 * normally cancels first, with an error that says why; this one ends the wait when Postgres cannot answer at all, as when
 * its container is paused, where a query would otherwise wait forever.
 */
const QUERY_TIMEOUT_MS = STATEMENT_TIMEOUT_MS + 1_000;

/**
 * Opens the database: a pool of connections, which opens the first one at the first query.
 *
 * Golden example of the db module: Drizzle and pg stay inside db/ and the repositories, so moving from one release
 * candidate to the next touches few files (ADR 0005).
 *
 * @param options - where the database is, who hears about broken idle connections, and how long a query may wait.
 * @returns the database, for `initDeps()`.
 */
export function createDatabase({ url, onIdleError, queryTimeoutMs = QUERY_TIMEOUT_MS }: DatabaseOptions): Database {
  const pool = new pg.Pool({
    connectionString: url,
    max: POOL_SIZE,
    connectionTimeoutMillis: CONNECT_TIMEOUT_MS,
    statement_timeout: STATEMENT_TIMEOUT_MS,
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
 * @param migrationsFolder - where the migrations are; only a spec passes another folder.
 */
export async function migrateDatabase(database: Database, migrationsFolder = MIGRATIONS_FOLDER): Promise<void> {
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
