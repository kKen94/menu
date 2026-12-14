import angular from '@analogjs/vite-plugin-angular';
import { configDefaults, defineConfig } from 'vitest/config';

// Fixed conditions for every test process, which inherits them from this one. The time zone is neither the app's
// (Europe/Rome) nor UTC, and has a half-hour offset, so code that silently uses the device's zone fails here instead of
// on a phone abroad; TEST_TZ runs the suite in another zone. The locale is English, so a text written without the
// app's locale (it-IT) shows in English and fails its spec. A spec checks both (src/__tests__/conditions.spec.ts).
process.env['TZ'] = process.env['TEST_TZ'] ?? 'Asia/Kolkata';
process.env['LC_ALL'] = 'en_US.UTF-8';

// The tests run in a random order, so one that depends on another fails; the seed is printed to replay an order. Only
// the main process prints it, and only under Vitest: other tools load this file too (Knip, to find the tests).
const seed = Number(process.env['TEST_SEED'] ?? Date.now());
process.env['TEST_SEED'] = String(seed);
if (process.env['VITEST'] !== undefined && process.env['VITEST_WORKER_ID'] === undefined) {
  process.stdout.write(`Test order seed: ${seed} (replay with TEST_SEED=${seed})\n`);
}

/** The specs that check the rules of the source files: they read them, and render nothing. */
const ARCHITECTURE_SPECS = 'src/__tests__/architecture/**/*.spec.ts';

export default defineConfig({
  plugins: [angular()],
  // Vite resolves the path aliases of tsconfig.json, the one list every tool reads.
  resolve: { tsconfigPaths: true },
  // Angular's partly compiled packages go through the plugin, which links them: left to Vite, they ask for the JIT
  // compiler when they run.
  ssr: { noExternal: [/fesm2022/, /fesm2015/] },
  test: {
    globals: false,
    pool: 'vmThreads',
    clearMocks: true,
    restoreMocks: true,
    retry: 0,
    sequence: { shuffle: true, seed },
    // Two projects: the app's specs run in a simulated browser, with Angular's test setup; the architecture specs read
    // the source files, in Node.
    projects: [
      {
        extends: true,
        test: {
          name: 'app',
          environment: 'jsdom',
          setupFiles: ['src/test-setup.ts'],
          include: ['src/**/*.spec.ts'],
          exclude: [...configDefaults.exclude, ARCHITECTURE_SPECS],
        },
      },
      { extends: true, test: { name: 'architecture', environment: 'node', include: [ARCHITECTURE_SPECS] } },
    ],
    coverage: {
      provider: 'v8',
      include: ['src/app/**/*.ts'],
      // The SDK is generated from the contract; a barrel only re-exports.
      exclude: ['src/app/api/generated/**', 'src/app/**/index.ts'],
      reporter: ['text', 'html'],
      // At the level measured when the skeleton was written: a new file comes with the tests that keep it there.
      thresholds: { statements: 100, branches: 100, functions: 100, lines: 100 },
    },
  },
});
