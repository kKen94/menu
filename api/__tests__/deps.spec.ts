import { describe, expect, it, vi } from 'vitest';

describe('Given the dependencies module, loaded fresh', () => {
  // vitest.setup.ts binds the dependencies for every spec, so this file loads a second copy of the module that nothing
  // has bound yet.
  const freshDeps = async (): Promise<typeof import('@deps')> => {
    vi.resetModules();
    return import('@deps');
  };

  describe('When nothing has bound the dependencies', () => {
    it('Then deps() throws an error that names the fix', async () => {
      expect.assertions(1);
      const fresh = await freshDeps();

      expect(() => fresh.deps()).toThrow('the entry point (server.ts, or vitest.setup.ts) calls initDeps()');
    });
  });

  describe('When initDeps() has bound them', () => {
    it('Then deps() returns exactly what was bound', async () => {
      expect.assertions(1);
      const fresh = await freshDeps();
      const bound = { environment: { nodeEnv: 'test', port: 3001, logLevel: 'warn', appVersion: '0.0.1' } } as const;

      fresh.initDeps(bound);

      expect(fresh.deps()).toBe(bound);
    });
  });
});
