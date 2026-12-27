import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { pushDevices, pushKeys } from '@db';
import { deps, initDeps } from '@deps';
import { newPushKeys } from '@helpers';
import type { Deps } from '@models';
import { PushRepository } from '@repositories';
import { sampleBrowser } from '../support/sample-push.ts';
import { type TestDatabase, createTestDatabase } from '../support/test-database.ts';

// On a real Postgres: what matters here is that a device is there once, and that the keys never change.
describe('Given the push repository', () => {
  let bound: Deps;
  let testDatabase: TestDatabase;
  const repository = new PushRepository();

  beforeAll(async () => {
    bound = deps();
    testDatabase = await createTestDatabase();
  });

  beforeEach(async () => {
    initDeps({ ...bound, database: testDatabase.database });
    await testDatabase.database.delete(pushDevices);
    await testDatabase.database.delete(pushKeys);
  });

  afterEach(() => {
    initDeps(bound);
  });

  afterAll(async () => {
    await testDatabase.drop();
  });

  describe('When a device asks for the notifications', () => {
    it('Then it is remembered as it describes itself, beside the others', async () => {
      expect.assertions(1);
      const [phone, tablet] = [sampleBrowser().device, sampleBrowser().device];

      await repository.putDevice(phone);
      await repository.putDevice(tablet);

      expect(new Set(await repository.devices())).toStrictEqual(new Set([phone, tablet]));
    });

    it('Then asking again it is there once, with what it says now', async () => {
      expect.assertions(1);
      const { device } = sampleBrowser();
      const now = sampleBrowser({ endpoint: device.endpoint, origin: 'https://other.test' }).device;
      await repository.putDevice(device);

      await repository.putDevice(now);

      await expect(repository.devices()).resolves.toStrictEqual([now]);
    });
  });

  describe('When a device is forgotten', () => {
    it('Then it alone goes', async () => {
      expect.assertions(1);
      const [phone, tablet] = [sampleBrowser().device, sampleBrowser().device];
      await repository.putDevice(phone);
      await repository.putDevice(tablet);

      await repository.removeDevice(phone.endpoint);

      await expect(repository.devices()).resolves.toStrictEqual([tablet]);
    });
  });

  describe('When the api needs its keys', () => {
    it('Then there are none until some are saved', async () => {
      expect.assertions(3);
      const keys = newPushKeys();

      await expect(repository.keys()).resolves.toBeUndefined();
      await expect(repository.addKeys(keys)).resolves.toStrictEqual(keys);
      await expect(repository.keys()).resolves.toStrictEqual(keys);
    });

    it('Then the first ones saved stay for good: whoever saves others gets those', async () => {
      expect.assertions(2);
      const pairs = Array.from({ length: 5 }, newPushKeys);

      const saved = await Promise.all(pairs.map(async keys => repository.addKeys(keys)));

      await expect(repository.keys()).resolves.toStrictEqual(saved[0]);
      expect(new Set(saved.map(({ publicKey }) => publicKey)).size).toBe(1);
    });
  });
});
