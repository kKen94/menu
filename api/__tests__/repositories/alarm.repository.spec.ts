import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { alarms } from '@db';
import { deps, initDeps } from '@deps';
import type { Deps } from '@models';
import { AlarmRepository } from '@repositories';
import { TIMER_ID } from '../mocks/alarm.mock.ts';
import { sampleAlarm } from '../support/sample-alarm.ts';
import { type TestDatabase, createTestDatabase } from '../support/test-database.ts';

// On a real Postgres: what matters here is that an alarm comes back as it was set, and which one each query touches.
describe('Given the alarm repository', () => {
  let bound: Deps;
  let testDatabase: TestDatabase;
  const repository = new AlarmRepository();
  /** The alarm of another timer, which nothing here is to touch. */
  const OTHER = sampleAlarm({ id: randomUUID(), title: 'Timer: Stew' });

  beforeAll(async () => {
    bound = deps();
    testDatabase = await createTestDatabase();
  });

  beforeEach(async () => {
    initDeps({ ...bound, database: testDatabase.database });
    await testDatabase.database.delete(alarms);
    await repository.put(OTHER);
  });

  afterEach(() => {
    initDeps(bound);
  });

  afterAll(async () => {
    await testDatabase.drop();
  });

  describe('When an alarm is set', () => {
    it('Then it comes back as it was set, to the millisecond, by itself and with the others', async () => {
      expect.assertions(2);
      const alarm = sampleAlarm({ ringsAt: new Date('2026-12-27T12:00:00.123Z') });

      await repository.put(alarm);

      await expect(repository.find(TIMER_ID)).resolves.toStrictEqual(alarm);
      expect(new Set(await repository.all())).toStrictEqual(new Set([OTHER, alarm]));
    });

    it('Then set again it is another one, in its place', async () => {
      expect.assertions(1);
      const later = sampleAlarm({ body: 'Turn it over', ringsAt: new Date('2026-12-27T12:01:00Z') });
      await repository.put(sampleAlarm());

      await repository.put(later);

      expect(new Set(await repository.all())).toStrictEqual(new Set([OTHER, later]));
    });
  });

  describe('When an alarm is taken away', () => {
    it('Then it alone goes, and one that is not there changes nothing, which the answer says', async () => {
      expect.assertions(4);
      await repository.put(sampleAlarm());

      await expect(repository.remove(TIMER_ID)).resolves.toBe(true);
      await expect(repository.remove(randomUUID())).resolves.toBe(false);
      await expect(repository.find(TIMER_ID)).resolves.toBeUndefined();
      await expect(repository.all()).resolves.toStrictEqual([OTHER]);
    });

    it('Then one that was set again meanwhile stays, when it is said when it was to ring', async () => {
      expect.assertions(2);
      const later = sampleAlarm({ ringsAt: new Date('2026-12-27T12:01:00Z') });
      await repository.put(later);

      await repository.remove(TIMER_ID, sampleAlarm().ringsAt);

      await expect(repository.find(TIMER_ID)).resolves.toStrictEqual(later);

      await repository.remove(TIMER_ID, later.ringsAt);

      await expect(repository.find(TIMER_ID)).resolves.toBeUndefined();
    });
  });
});
