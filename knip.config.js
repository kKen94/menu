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
      // The process starts from dist/server.js (npm start), built from this file.
      entry: ['src/server.ts'],
    },
    dto: {},
  },
};
