import type { Database } from './database.model.ts';
import type { Environment } from './environment.model.ts';

/**
 * What the api takes from outside: each entry point binds all of it once, before the app serves a request (server.ts
 * in production, vitest.setup.ts in the tests). The type has no optional field, so an entry point that forgets one does
 * not compile.
 */
export interface Deps {
  /** The environment, read and checked at startup. */
  environment: Environment;
  /** The database, already migrated: the repositories query it. */
  database: Database;
}
