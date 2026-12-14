import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type Deps, deps, initDeps } from '@deps';
import { HealthService } from '@services';

describe('Given the health service', () => {
  let bound: Deps;

  beforeEach(() => {
    bound = deps();
    initDeps({ environment: { ...bound.environment, appVersion: '2.0.0-rc.1' } });
  });

  afterEach(() => {
    initDeps(bound);
  });

  describe('When it is asked for a report', () => {
    it('Then it says ok, with the version of the running build', () => {
      expect.assertions(1);

      expect(new HealthService().report()).toEqual({ status: 'ok', version: '2.0.0-rc.1' });
    });
  });
});
