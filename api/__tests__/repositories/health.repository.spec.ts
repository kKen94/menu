import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { closeDatabase, createDatabase } from '@db';
import { deps, initDeps } from '@deps';
import type { Deps } from '@models';
import { HealthRepository } from '@repositories';
import { type TestDatabase, createTestDatabase } from '../support/test-database.ts';

// On a real Postgres, started once for the run by __tests__/setup/postgres.global.ts: a faked database would answer
// whatever the spec says, and hide a wrong query.
describe('Given the health repository', () => {
  let bound: Deps;
  let testDatabase: TestDatabase;

  beforeAll(async () => {
    bound = deps();
    testDatabase = await createTestDatabase();
  });

  afterEach(() => {
    initDeps(bound);
  });

  afterAll(async () => {
    await testDatabase.drop();
  });

  describe('When the database answers', () => {
    it('Then ping resolves', async () => {
      expect.assertions(1);
      initDeps({ ...bound, database: testDatabase.database });

      await expect(new HealthRepository().ping()).resolves.toBeUndefined();
    });
  });

  describe('When nothing answers at the database’s address', () => {
    it('Then ping rejects, with the driver’s error behind Drizzle’s', async () => {
      expect.assertions(1);
      const nowhere = createDatabase({ url: 'postgres://nobody@127.0.0.1:1/nowhere', onIdleError: () => undefined });
      initDeps({ ...bound, database: nowhere });

      try {
        await expect(new HealthRepository().ping()).rejects.toMatchObject({ cause: { code: 'ECONNREFUSED' } });
      } finally {
        await closeDatabase(nowhere);
      }
    });
  });
});
