/**
 * Knip: files, exports and dependencies that nothing uses. It reads the workspaces from package.json, and the entry
 * points of each tool (Vitest, ESLint, commitlint, lint-staged, husky) from their configs.
 *
 * @type {import('knip').KnipConfig}
 */
export default {
  workspaces: {
    '.': {
      // secretlint loads its preset by the name in .secretlintrc.json, a file Knip does not read.
      ignoreDependencies: ['@secretlint/secretlint-rule-preset-recommend'],
    },
    api: {
      // The process starts from dist/server.js (npm start), built from this file. The fixtures, a schema and two
      // configurations, are loaded by drizzle-kit, from a path in __tests__/architecture/migrations.spec.ts.
      entry: ['src/server.ts', '__tests__/architecture/fixtures/*.ts'],
    },
    client: {
      // The browser loads them: the theme from index.html, before Angular starts, and the service worker by the name
      // app.config.ts registers. Knip reads neither the page nor a name in a text.
      entry: ['public/theme.js', 'public/service-worker.js'],
    },
    dto: {},
  },
};
