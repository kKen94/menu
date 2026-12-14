import comments from '@eslint-community/eslint-plugin-eslint-comments/configs';
import eslint from '@eslint/js';
import prettier from 'eslint-config-prettier';
import { createTypeScriptImportResolver } from 'eslint-import-resolver-typescript';
import { importX } from 'eslint-plugin-import-x';
import tseslint from 'typescript-eslint';

/** A double cast through `unknown` silences the type checker instead of fixing the type. */
export const NO_DOUBLE_CAST = {
  selector: "TSAsExpression[expression.type='TSAsExpression'][expression.typeAnnotation.type='TSUnknownKeyword']",
  message: 'No `as unknown as`: fix the type, or narrow it with a check.',
};

/**
 * The ESLint rules every TypeScript workspace shares. A workspace's eslint.config.js passes its own folder, adds the
 * rules of its own after these, and ends with `prettier`. ESLint runs from the root (`npm run lint`), and finds each
 * workspace's config from the folder of the file it checks.
 *
 * @param {string} dirname The workspace folder, where its tsconfig.json is.
 */
export function baseConfig(dirname) {
  return [
    { ignores: ['dist/', 'coverage/', 'eslint.config.js'] },
    { linterOptions: { reportUnusedDisableDirectives: 'error' } },
    eslint.configs.recommended,
    // The TypeScript rules, on TypeScript files only: a JavaScript file (a script, a config) or an Angular template has
    // no type information.
    { files: ['**/*.ts'], extends: [tseslint.configs.recommendedTypeChecked, tseslint.configs.stylistic] },
    comments.recommended,
    {
      files: ['**/*.ts'],
      plugins: { 'import-x': importX },
      languageOptions: {
        parserOptions: { projectService: true, tsconfigRootDir: dirname },
      },
      settings: {
        // The resolver reads the path aliases from tsconfig.json, like every other tool.
        'import-x/resolver-next': [createTypeScriptImportResolver({ project: `${dirname}/tsconfig.json` })],
      },
      rules: {
        // Every eslint-disable comment says why, after `--`.
        '@eslint-community/eslint-comments/require-description': 'error',
        '@typescript-eslint/array-type': ['error', { default: 'array' }],
        '@typescript-eslint/ban-ts-comment': [
          'error',
          { 'ts-expect-error': true, 'ts-ignore': true, 'ts-nocheck': true },
        ],
        '@typescript-eslint/explicit-function-return-type': 'error',
        '@typescript-eslint/explicit-member-accessibility': ['error', { accessibility: 'no-public' }],
        '@typescript-eslint/explicit-module-boundary-types': 'error',
        '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
        // Every import is declared in the package.json next to the file: one that only works because npm installs the
        // root's packages where every workspace sees them breaks with another installer, or in a workspace built alone.
        'import-x/no-extraneous-dependencies': 'error',
        // Node, then packages, then path aliases, then relative paths.
        'import-x/order': [
          'error',
          {
            groups: ['builtin', 'external', 'internal', 'parent', 'sibling', 'index'],
            alphabetize: { order: 'asc', caseInsensitive: true },
          },
        ],
        'sort-imports': [
          'error',
          {
            ignoreCase: false,
            ignoreDeclarationSort: true,
            ignoreMemberSort: false,
            memberSyntaxSortOrder: ['none', 'all', 'multiple', 'single'],
            allowSeparatedGroups: false,
          },
        ],
        // The api logs through its winston logger (api/src/helpers/logger.helper.ts); the other workspaces do not log.
        'no-console': 'error',
        'no-restricted-syntax': ['error', NO_DOUBLE_CAST],
        // Size limits: at most 400 lines per file and 75 per function.
        'max-lines': ['error', { max: 400, skipBlankLines: true, skipComments: true }],
        'max-lines-per-function': ['error', { max: 75, skipBlankLines: true, skipComments: true }],
      },
    },
  ];
}

// The workspace configs import ESLint's own helper from here too: ESLint is declared at the root, and a workspace
// imports only what its own package.json declares.
export { defineConfig } from 'eslint/config';
export { prettier };
