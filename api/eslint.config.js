import vitest from '@vitest/eslint-plugin';

import { baseConfig, defineConfig, prettier } from '../eslint.base.js';
import { RESTRICTED_SYNTAX } from '../eslint.restricted-syntax.js';

export default defineConfig(
  baseConfig(import.meta.dirname),
  {
    files: ['src/**/*.ts'],
    ignores: ['src/configs/**'],
    rules: {
      'no-restricted-syntax': ['error', ...RESTRICTED_SYNTAX.doubleCast, ...RESTRICTED_SYNTAX.environmentReads],
    },
  },
  {
    files: ['__tests__/**/*.ts', 'vitest.setup.ts'],
    plugins: { vitest },
    rules: {
      ...vitest.configs.recommended.rules,
      // A committed `.only` runs one test and passes; a skipped test hides what it checked.
      'vitest/no-focused-tests': 'error',
      'vitest/no-disabled-tests': 'error',
      // `expect(value, message)` is Vitest's: the message says which case failed.
      'vitest/valid-expect': ['error', { maxArgs: 2 }],
      // supertest types a response body as `any`; the assertions on it are what checks its shape.
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      // `expect(object.method).toHaveBeenCalled…` reads a spied method without calling it.
      '@typescript-eslint/unbound-method': 'off',
      // A spec is a long list of cases: the size limits are for the code under test.
      'max-lines': 'off',
      'max-lines-per-function': 'off',
    },
  },
  prettier,
);
