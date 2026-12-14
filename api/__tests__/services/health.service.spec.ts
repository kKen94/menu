import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deps, initDeps } from '@deps';
import type { Deps } from '@models';
import { ServiceUnavailableError } from '@models';
import { healthRepository } from '@repositories';
import { HealthService } from '@services';

// The repository is replaced here, at the service's edge: its own spec runs it on a real Postgres
// (__tests__/repositories/health.repository.spec.ts).
describe('Given the health service', () => {
  let bound: Deps;

  beforeEach(() => {
    bound = deps();
    initDeps({ ...bound, environment: { ...bound.environment, appVersion: '2.0.0-rc.1' } });
  });

  afterEach(() => {
    initDeps(bound);
  });

  describe('When the database answers', () => {
    it('Then the report says ok, with the version of the running build', async () => {
      expect.assertions(2);
      const ping = vi.spyOn(healthRepository, 'ping').mockResolvedValue();

      await expect(new HealthService().report()).resolves.toEqual({
        status: 'ok',
        version: '2.0.0-rc.1',
        database: 'ok',
      });
      expect(ping).toHaveBeenCalledTimes(1);
    });
  });

  describe('When the database does not answer', () => {
    it('Then it fails with a 503 that keeps the driver’s error as the cause, for the log', async () => {
      expect.assertions(3);
      const refused = new Error('connect ECONNREFUSED 127.0.0.1:5432');
      vi.spyOn(healthRepository, 'ping').mockRejectedValue(refused);

      const failure = await new HealthService().report().catch((error: unknown) => error);

      expect(failure).toBeInstanceOf(ServiceUnavailableError);
      expect(failure).toMatchObject({ statusCode: 503, message: 'The database does not answer' });
      expect((failure as Error).cause).toBe(refused);
    });
  });
});
