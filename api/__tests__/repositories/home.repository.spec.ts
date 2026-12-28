import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { homeWebhooks } from '@db';
import { deps, initDeps } from '@deps';
import type { Deps } from '@models';
import { HomeRepository } from '@repositories';
import { type TestDatabase, createTestDatabase } from '../support/test-database.ts';

// On a real Postgres: what matters here is that there is one address at most, the last.
describe('Given the repository of Home Assistant', () => {
  let bound: Deps;
  let testDatabase: TestDatabase;
  const repository = new HomeRepository();
  const [FIRST, SECOND] = ['http://home.test/api/webhook/first', 'http://home.test/api/webhook/second'] as const;

  beforeAll(async () => {
    bound = deps();
    testDatabase = await createTestDatabase();
  });

  beforeEach(async () => {
    initDeps({ ...bound, database: testDatabase.database });
    await testDatabase.database.delete(homeWebhooks);
  });

  afterEach(() => {
    initDeps(bound);
  });

  afterAll(async () => {
    await testDatabase.drop();
  });

  describe('When it is connected', () => {
    it('Then the address is there, and another one takes its place', async () => {
      expect.assertions(4);

      await expect(repository.webhook()).resolves.toBeUndefined();

      await repository.putWebhook(FIRST);

      await expect(repository.webhook()).resolves.toBe(FIRST);

      await repository.putWebhook(SECOND);

      await expect(repository.webhook()).resolves.toBe(SECOND);
      await expect(testDatabase.database.$count(homeWebhooks)).resolves.toBe(1);
    });
  });

  describe('When it is disconnected', () => {
    it('Then the address goes, and doing it again changes nothing', async () => {
      expect.assertions(1);
      await repository.putWebhook(FIRST);

      await repository.removeWebhook();
      await repository.removeWebhook();

      await expect(repository.webhook()).resolves.toBeUndefined();
    });
  });
});
