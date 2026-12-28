import vitest from '@vitest/eslint-plugin';
import angular from 'angular-eslint';
import rxjs from 'eslint-plugin-rxjs-x';

import { baseConfig, defineConfig, NO_DOUBLE_CAST, prettier } from '../eslint.base.js';

/** The browser's own ways to make a request: they would skip the interceptors, so the app uses HttpClient. */
const RAW_REQUESTS = [
  { selector: "CallExpression[callee.name='fetch']", message: 'Use HttpClient, through a facade: not fetch().' },
  {
    selector:
      "CallExpression[callee.type='MemberExpression'][callee.object.name=/^(window|globalThis|self)$/][callee.property.name='fetch']",
    message: 'Use HttpClient, through a facade: not fetch().',
  },
  { selector: "NewExpression[callee.name='XMLHttpRequest']", message: 'Use HttpClient, through a facade.' },
];

export default defineConfig(
  // Generated from the contract by `npm run generate:api`: never edited by hand, so never linted.
  { ignores: ['src/app/api/generated/', '.angular/'] },
  baseConfig(import.meta.dirname),
  {
    files: ['**/*.ts'],
    extends: [angular.configs.tsRecommended, rxjs.configs.recommended],
    processor: angular.processInlineTemplates,
    rules: {
      '@angular-eslint/component-selector': ['error', { type: 'element', prefix: 'menu', style: 'kebab-case' }],
      '@angular-eslint/directive-selector': ['error', { type: 'attribute', prefix: 'menu', style: 'camelCase' }],
      // Today's Angular only: standalone components, inject(), signals, OnPush.
      '@angular-eslint/prefer-standalone': 'error',
      '@angular-eslint/prefer-inject': 'error',
      '@angular-eslint/prefer-signals': 'error',
      '@angular-eslint/prefer-on-push-component-change-detection': 'error',
      '@angular-eslint/no-uncalled-signals': 'error',
      // One reactive style: a Subject stays private, streams are flattened, a public stream property ends in `$`.
      'rxjs-x/no-exposed-subjects': 'error',
      'rxjs-x/finnish': [
        'error',
        { functions: false, methods: false, parameters: false, variables: false, properties: true },
      ],
      'rxjs-x/no-nested-subscribe': 'error',
      'rxjs-x/no-subscribe-in-pipe': 'error',
      'rxjs-x/no-unsafe-subject-next': 'error',
      'no-restricted-syntax': ['error', NO_DOUBLE_CAST, ...RAW_REQUESTS],
    },
  },
  {
    // The time is read in one place, so a spec can set it.
    files: ['src/app/**/*.ts'],
    ignores: ['src/app/helpers/clock.helper.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        NO_DOUBLE_CAST,
        ...RAW_REQUESTS,
        {
          selector: "NewExpression[callee.name='Date'][arguments.length=0]",
          message: 'Read the time from CLOCK (helpers/clock.helper.ts), so a spec can set it.',
        },
        {
          selector: "CallExpression[callee.object.name='Date'][callee.property.name='now']",
          message: 'Read the time from CLOCK (helpers/clock.helper.ts), so a spec can set it.',
        },
      ],
    },
  },
  {
    // A component keeps its state in signals: a Subject is mutable state, and belongs in a service.
    files: ['src/app/components/**/*.ts', 'src/app/app.component.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'rxjs',
              importNames: ['Subject', 'BehaviorSubject', 'ReplaySubject', 'AsyncSubject'],
              message: 'A component keeps its state in signals: keep a Subject in a service.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/app/**/*.html'],
    extends: [angular.configs.templateRecommended, angular.configs.templateAccessibility],
    rules: {
      // Built-in control flow and class bindings: no *ngIf, *ngFor or ngClass.
      '@angular-eslint/template/prefer-control-flow': 'error',
      '@angular-eslint/template/no-empty-control-flow': 'error',
      '@angular-eslint/template/prefer-class-binding': 'error',
    },
  },
  {
    // Runs in the browser before Angular, as a plain script: see index.html.
    files: ['public/theme.js'],
    languageOptions: { sourceType: 'script', globals: { document: 'readonly', localStorage: 'readonly' } },
  },
  {
    // Runs in the browser apart from the pages: see app.config.ts.
    files: ['public/service-worker.js'],
    languageOptions: {
      sourceType: 'script',
      globals: {
        self: 'readonly',
        importScripts: 'readonly',
        setTimeout: 'readonly',
        URL: 'readonly',
        caches: 'readonly',
      },
    },
  },
  {
    files: ['src/__tests__/**/*.ts', 'src/test-setup.ts'],
    plugins: { vitest },
    rules: {
      ...vitest.configs.recommended.rules,
      // A committed `.only` runs one test and passes; a skipped test hides what it checked.
      'vitest/no-focused-tests': 'error',
      'vitest/no-disabled-tests': 'error',
      // `expect(value, message)` is Vitest's: the message says which case failed.
      'vitest/valid-expect': ['error', { maxArgs: 2 }],
      // A spec is a long list of cases: the size limits are for the code under test.
      'max-lines': 'off',
      'max-lines-per-function': 'off',
    },
  },
  prettier,
);
