import { sql } from 'drizzle-orm';
import { deps } from '@deps';

/**
 * Checks that the database answers.
 *
 * Golden example of a repository: the queries, and nothing else. It reads the database through `deps()`, so a spec
 * binds a database of its own, a real Postgres started by Testcontainers (ADR 0005). A value that goes into a query is
 * a parameter of the `sql` tag, never text joined into the query.
 */
export class HealthRepository {
  /**
   * Runs the smallest query there is.
   *
   * @throws Error from the driver when the database does not answer: no connection within the timeout, or an error.
   */
  async ping(): Promise<void> {
    await deps().database.execute(sql`select 1`);
  }
}

/** The instance the services use. */
export const healthRepository = new HealthRepository();
