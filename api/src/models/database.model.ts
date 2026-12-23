import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import type { Pool } from 'pg';
import type { relations } from '@db';

/** The database the api queries: Drizzle over a pool of connections, typed with the tables and their relations. */
export type Database = NodePgDatabase<typeof relations> & { $client: Pool };

/** The database inside a transaction: what the queries of one change run on, so they are all kept or none is. */
export type DatabaseTransaction = Parameters<Parameters<Database['transaction']>[0]>[0];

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
