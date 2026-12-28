import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PostgreSqlContainer } from '@testcontainers/postgresql';
import pg from 'pg';
import type { TestProject } from 'vitest/node';
import { closeDatabase, createDatabase, migrateDatabase } from '@db';
import { RYUK_IMAGE, TEMPLATE_DATABASE } from '../support/containers.ts';
import { COMPOSE_DEV, SCRIPTS } from '../support/paths.ts';

declare module 'vitest' {
  export interface ProvidedContext {
    /** The test Postgres, as its owner: `createTestDatabase()` creates and drops each spec's database through it. */
    postgresAdminUrl: string;
    /** The database with every migration applied, which each spec's database is copied from. */
    postgresTemplate: string;
    /** The container Postgres runs in, with the repo's scripts under /scripts (__tests__/support/postgres-shell.ts). */
    postgresContainerId: string;
  }
}

/**
 * Reads the Postgres image from compose.dev.yaml, so its tag and digest are written in one place.
 *
 * @returns the image, with its digest.
 * @throws Error when the file does not have exactly one image.
 */
function postgresImage(): string {
  const images = [...readFileSync(COMPOSE_DEV, 'utf8').matchAll(/^\s+image:\s*(\S+)\s*$/gm)].map(match => match[1]);
  const [image] = images;
  if (images.length !== 1 || image === undefined) {
    throw new Error(`compose.dev.yaml should name one image, the database's, and names ${images.length}.`);
  }
  return image;
}

/**
 * Starts Postgres once for the run of the database specs (`DATABASE_SPECS` in __tests__/support/paths.ts), in a
 * container that Testcontainers removes at the end. It applies the migrations once, to a template, so a spec's database
 * is a quick copy of it instead of a new migration run. A run that selects no database spec does not start it, and
 * needs no Docker (the `database` project in vitest.config.ts).
 *
 * @param project - the Vitest project, which hands the specs the addresses through `inject()`.
 * @returns the teardown, which stops the container.
 */
export default async function setup(project: TestProject): Promise<() => Promise<void>> {
  // Set, not defaulted: Testcontainers reads it when it starts Ryuk, and a value left in the shell would skip the pin.
  process.env['RYUK_CONTAINER_IMAGE'] = RYUK_IMAGE;
  // Testcontainers publishes the port on every interface of this machine, and cannot be told otherwise: a password of
  // its own for each run, instead of the module's `test`, keeps the network out of the test database.
  const container = await new PostgreSqlContainer(postgresImage())
    .withPassword(randomUUID())
    .withCopyDirectoriesToContainer([{ source: SCRIPTS, target: '/scripts' }])
    .start()
    .catch((error: unknown) => {
      throw new Error('The database specs start Postgres with Docker: start Docker, then run the tests again.', {
        cause: error,
      });
    });
  const adminUrl = container.getConnectionUri();

  const admin = new pg.Client({ connectionString: adminUrl });
  await admin.connect();
  await admin.query(`CREATE DATABASE ${TEMPLATE_DATABASE}`);
  await admin.end();

  const templateUrl = new URL(adminUrl);
  templateUrl.pathname = `/${TEMPLATE_DATABASE}`;
  const database = createDatabase({ url: templateUrl.href, onIdleError: () => undefined });
  await migrateDatabase(database);
  // A database is copied only while nobody is connected to it.
  await closeDatabase(database);

  project.provide('postgresAdminUrl', adminUrl);
  project.provide('postgresTemplate', TEMPLATE_DATABASE);
  project.provide('postgresContainerId', container.getId());
  return async () => {
    await container.stop();
  };
}
