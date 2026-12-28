import swc from 'unplugin-swc';
import { configDefaults, defineConfig } from 'vitest/config';
import { aliasFiles } from './__tests__/support/alias-files.ts';
import { DATABASE_SPECS } from './__tests__/support/paths.ts';

// Fixed conditions for every test process, which inherits them from this one. The time zone is neither the app's
// (Europe/Rome) nor UTC, and has a half-hour offset, so code that silently uses the machine's zone fails here instead of
// in production; TEST_TZ runs the suite in another zone. The locale is fixed too. A spec checks both
// (__tests__/architecture/conditions.spec.ts).
process.env['TZ'] = process.env['TEST_TZ'] ?? 'Asia/Kolkata';
process.env['LC_ALL'] = 'en_US.UTF-8';

// A proxy variable would carry a test's request past the network guard (__tests__/setup/network-guard.ts): the only
// socket the guard would see is the one to the proxy on 127.0.0.1. Node reads NODE_USE_ENV_PROXY when a process starts,
// so they are cleared here, before the test processes start.
for (const name of ['HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY', 'NODE_USE_ENV_PROXY']) {
  delete process.env[name];
  delete process.env[name.toLowerCase()];
}
process.env['NO_PROXY'] = '*';
process.env['no_proxy'] = '*';

// The tests run in a random order, so one that depends on another fails; the seed is printed to replay an order. The test
// processes inherit it, so a spec that imports this file gets the same seed, and only the main process prints it. Other
// tools load this file too (Knip, to find the tests): Vitest sets VITEST, so they print nothing.
const seed = Number(process.env['TEST_SEED'] ?? Date.now());
process.env['TEST_SEED'] = String(seed);
if (process.env['VITEST'] !== undefined && process.env['VITEST_WORKER_ID'] === undefined) {
  process.stdout.write(`Test order seed: ${seed} (replay with TEST_SEED=${seed})\n`);
}

export default defineConfig({
  // swc, not esbuild: routing-controllers and class-validator read the decorator metadata only swc and tsc emit.
  plugins: [
    swc.vite({
      jsc: {
        parser: { syntax: 'typescript', decorators: true },
        target: 'es2022',
        transform: { legacyDecorator: true, decoratorMetadata: true },
      },
      module: { type: 'es6' },
    }),
  ],
  resolve: { alias: aliasFiles() },
  test: {
    environment: 'node',
    globals: false,
    // The network guard is first, so nothing loaded before it can open a connection.
    setupFiles: ['./__tests__/setup/network-guard.ts', './vitest.setup.ts'],
    clearMocks: true,
    restoreMocks: true,
    retry: 0,
    sequence: { shuffle: true, seed },
    // Two projects, so a run that needs no database needs no Docker either: the architecture specs, and the link
    // check the pre-commit hook runs. Both share everything above.
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: ['__tests__/**/*.spec.ts'],
          exclude: [...configDefaults.exclude, ...DATABASE_SPECS],
        },
      },
      {
        extends: true,
        test: {
          name: 'database',
          include: DATABASE_SPECS,
          // These specs wait for programs in a container, and how long that takes is up to the machine: on the CI's
          // runner, Vitest's five seconds failed a test that was only slow. A script that never ends is stopped sooner,
          // by the spec that runs it (__tests__/support/postgres-shell.ts).
          testTimeout: 120_000,
          hookTimeout: 120_000,
          // Starts Postgres in Docker once per run, and only when a selected spec is a database spec.
          globalSetup: ['./__tests__/setup/postgres.global.ts'],
        },
      },
    ],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: [
        // The entry point reads the real environment and listens on a port: it is run from dist, by hand until the
        // release has its smoke test (ADR 0010).
        'src/server.ts',
      ],
      reporter: ['text', 'html'],
      // At the level measured when the skeleton was written: a new file comes with the tests that keep it there.
      thresholds: { statements: 100, branches: 100, functions: 100, lines: 100 },
    },
  },
});
