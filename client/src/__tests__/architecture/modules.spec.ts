import { readdirSync } from 'node:fs';
import { join, posix } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  APP_SRC,
  aliases,
  appPath,
  dynamicImportsOf,
  importsOf,
  moduleOf,
  syntaxOf,
  tsFiles,
  typeOnlyImportsOf,
} from './_helpers';

/**
 * Which modules each module may import (docs/architecture.md, "The client modules"): the pages and the pieces read the
 * facades, the facades call the SDK, and nothing goes back up. A module not in this table is not allowed to exist. The
 * models and the constants import types alone (`import type`), which load nothing at run time.
 */
const MAY_IMPORT: Record<string, readonly string[]> = {
  app: ['views', 'utils', 'services', 'interceptors', 'helpers', 'models', 'constants'],
  views: ['utils', 'services', 'helpers', 'models', 'constants'],
  utils: ['services', 'helpers', 'models', 'constants'],
  services: ['api', 'helpers', 'models', 'constants'],
  interceptors: ['helpers', 'models', 'constants'],
  helpers: ['models', 'constants'],
  models: ['constants'],
  constants: ['models'],
  api: [],
};

/** The modules whose imports are types alone: a model describes data, a constant is a fixed value. */
const TYPES_ONLY: readonly string[] = ['models', 'constants'];

/** The modules the skeleton already has: a rule about one of them that walks nothing fails instead of passing. */
const MODULES_NOW = ['app', 'views', 'utils', 'services', 'interceptors', 'helpers', 'models', 'constants'];

/** Libraries that belong to a few modules only, so the pages never reach the network or the browser's machinery. */
const PACKAGE_RULES: readonly { specifiers: RegExp; label: string; modules: readonly string[] }[] = [
  { specifiers: /^@angular\/common\/http(\/|$)/, label: "Angular's HTTP client", modules: ['interceptors', 'app'] },
  { specifiers: /^@angular\/service-worker(\/|$)/, label: 'the service worker', modules: ['services', 'app'] },
  { specifiers: /^dto$/, label: 'the dto package', modules: ['models', 'interceptors'] },
];

interface SourceImports {
  /** The file, relative to src/app/, with forward slashes. */
  file: string;
  /** The module specifiers it imports. */
  specifiers: readonly string[];
  /** Those of them it imports for their types alone, with `import type`; none when left out. */
  typeOnly?: readonly string[];
  /** Those of them it loads with `import()`, once per call; none when left out. */
  dynamic?: readonly string[];
}

/**
 * Checks a relative import: it stays in its module, but for the pages, which app.routes.ts loads with `import()`.
 *
 * @param file - the importing file, relative to src/app/.
 * @param specifier - the relative specifier.
 * @param onlyDynamic - whether the file loads it with `import()` alone, and never with a static import.
 * @returns the module the import reaches, or the problem with it.
 */
function relativeTarget(file: string, specifier: string, onlyDynamic: boolean): { target?: string; problem?: string } {
  const path = posix.normalize(posix.join(posix.dirname(file), specifier));
  if (path.startsWith('../')) {
    return {
      problem: `src/app/${file} imports '${specifier}', outside src/app/. Another package is imported by its name.`,
    };
  }
  const from = moduleOf(file);
  const target = moduleOf(path);
  if (target === 'views' && from !== 'views' && !onlyDynamic) {
    return {
      problem:
        `src/app/${file} imports the page '${specifier}' statically: a page is loaded when it first opens, with ` +
        '`loadComponent: () => import(…)` in app.routes.ts.',
    };
  }
  if (target !== from && target !== 'views') {
    return {
      problem:
        `src/app/${file} imports '${specifier}', in ${target}, by a relative path. Import a module through its alias ` +
        '(@services, @models…), so the module decides what it exposes.',
    };
  }
  return { target };
}

/**
 * Checks files against the rules above.
 *
 * @param sources - each file with what it imports.
 * @param aliasTargets - each alias with the src/app/-relative file it stands for.
 * @returns one line per broken rule, saying what to do instead; empty when every rule holds.
 */
function violationsOf(sources: readonly SourceImports[], aliasTargets: Record<string, string>): string[] {
  const problems: string[] = [];
  for (const { file, specifiers, typeOnly = [], dynamic = [] } of sources) {
    const from = moduleOf(file);
    const allowed = MAY_IMPORT[from];
    if (!allowed) {
      problems.push(
        `src/app/${file}: '${from}' is not a module of the client. Move the file into a module, or add the module to ` +
          'docs/architecture.md and to MAY_IMPORT in this spec.',
      );
      continue;
    }
    for (const specifier of specifiers) {
      let target: string | undefined;
      if (specifier.startsWith('.')) {
        // The same page can be loaded with `import()` and imported statically in one file: each import counts.
        const count = (list: readonly string[]): number => list.filter(item => item === specifier).length;
        const checked = relativeTarget(file, specifier, count(specifiers) === count(dynamic));
        if (checked.problem !== undefined) {
          problems.push(checked.problem);
          continue;
        }
        target = checked.target;
      } else if (TYPES_ONLY.includes(from) && !typeOnly.includes(specifier)) {
        problems.push(
          `src/app/${file} imports '${specifier}' for its values: ${from} import types alone, with \`import type\`, ` +
            'and load nothing at run time.',
        );
        continue;
      } else if (specifier.startsWith('@') && !specifier.includes('/')) {
        const aliasTarget = aliasTargets[specifier];
        if (aliasTarget === undefined) {
          problems.push(`src/app/${file} imports '${specifier}', which is not an alias in client/tsconfig.json.`);
          continue;
        }
        target = moduleOf(aliasTarget);
        if (target === from) {
          problems.push(
            `src/app/${file} imports its own module through '${specifier}'. Import the sibling file directly ` +
              "('./other.helper'): the module's barrel imports this file, so the alias makes a cycle.",
          );
          continue;
        }
      } else {
        problems.push(...packageProblems(file, from, specifier, typeOnly));
        continue;
      }
      if (target !== undefined && target !== from && !allowed.includes(target)) {
        const list = allowed.length > 0 ? allowed.join(', ') : 'no other module';
        problems.push(
          `src/app/${file} imports '${specifier}': ${from} may not import ${target} (it may import ${list}). Move ` +
            'the shared code down to a module both may import, or reach it through a facade in services/.',
        );
      }
    }
  }
  return problems;
}

/**
 * Checks an import of a library against the rules on libraries.
 *
 * @param file - the importing file, relative to src/app/.
 * @param from - its module.
 * @param specifier - the library's specifier.
 * @param typeOnly - the specifiers the file imports for their types alone.
 * @returns one line per broken rule.
 */
function packageProblems(file: string, from: string, specifier: string, typeOnly: readonly string[]): string[] {
  const problems: string[] = [];
  for (const rule of PACKAGE_RULES) {
    if (rule.specifiers.test(specifier) && !rule.modules.includes(from)) {
      problems.push(
        `src/app/${file} imports '${specifier}': ${rule.label} belongs to ${rule.modules.join(', ')} only. A page ` +
          'or a piece reaches the api through a facade in services/, which calls the SDK.',
      );
    }
  }
  if (specifier === 'dto' && !typeOnly.includes(specifier)) {
    problems.push(
      `src/app/${file} imports 'dto' for its values: the client takes its types alone, with \`import type\`. Its ` +
        "classes carry class-validator's decorators, which would end up in the app's bundle.",
    );
  }
  return problems;
}

describe('Given the rules on what each module of the client may import', () => {
  const aliasTargets = aliases();

  describe('When the rules check files written to pass them', () => {
    it('Then they find nothing', () => {
      expect.assertions(1);

      const problems = violationsOf(
        [
          {
            file: 'components/views/today/today.component.ts',
            specifiers: ['@angular/core', 'rxjs', '@components', '@services', '@helpers', '@models', '@constants'],
          },
          {
            file: 'components/utils/theme-switch/theme-switch.component.ts',
            specifiers: ['@angular/core', '@angular/router', '@services', '@models', '../icon/icon.component'],
          },
          {
            file: 'services/health.service.ts',
            specifiers: ['@angular/core/rxjs-interop', 'rxjs', '@api', '@helpers', '@models', './theme.service'],
          },
          {
            file: 'interceptors/error.interceptor.ts',
            specifiers: ['@angular/common/http', 'dto', 'rxjs', '@models', '@constants'],
            typeOnly: ['dto'],
          },
          {
            file: 'app.routes.ts',
            specifiers: ['@angular/router', './components/views/today/today.component'],
            dynamic: ['./components/views/today/today.component'],
          },
          {
            file: 'app.config.ts',
            specifiers: [
              '@angular/common/http',
              '@angular/service-worker',
              '@helpers',
              '@interceptors',
              './app.routes',
            ],
          },
          {
            file: 'models/api-error.model.ts',
            specifiers: ['dto', '@constants', './icon-name.type'],
            typeOnly: ['dto', '@constants'],
          },
          { file: 'constants.ts', specifiers: ['@models'], typeOnly: ['@models'] },
          { file: 'helpers/days.helper.ts', specifiers: ['@angular/core', '@constants', '@models'] },
        ],
        aliasTargets,
      );

      expect(problems).toEqual([]);
    });
  });

  describe('When the rules check files written to break them', () => {
    it.each([
      ['a page calling the SDK', 'components/views/today/today.component.ts', '@api', 'views may not import api'],
      ['a piece calling the SDK', 'components/utils/icon/icon.component.ts', '@api', 'utils may not import api'],
      ['HttpClient in a facade', 'services/health.service.ts', '@angular/common/http', "Angular's HTTP client belongs"],
      ['the HTTP testing tools in a page', 'components/views/a/a.component.ts', '@angular/common/http/testing', 'HTTP'],
      ['the service worker in a page', 'components/views/a/a.component.ts', '@angular/service-worker', 'belongs to'],
      ['dto in a facade', 'services/a.service.ts', 'dto', 'the dto package belongs to', true],
      ['dto loaded for its values', 'interceptors/error.interceptor.ts', 'dto', 'the client takes its types alone'],
      [
        'a page imported statically',
        'app.routes.ts',
        './components/views/today/today.component',
        'when it first opens',
      ],
      ['a page imported by a piece', 'components/utils/a/a.component.ts', '../../views/b/b.component', 'statically'],
      [
        'a relative path into another module',
        'components/utils/a/a.component.ts',
        '../../../services/a',
        'relative path',
      ],
      ['its own alias', 'helpers/days.helper.ts', '@helpers', 'imports its own module'],
      ['an alias that does not exist', 'services/a.service.ts', '@nothing', 'not an alias'],
      ['a path out of src/app', 'services/a.service.ts', '../../../../api/src/models/index', 'outside src/app/'],
      ['a file in an unknown module', 'shared/a.ts', '@models', "'shared' is not a module"],
      ['a model loading a module', 'models/a.model.ts', '@constants', 'import types alone'],
      ['a model loading a library', 'models/a.model.ts', 'rxjs', 'import types alone'],
      ['a constant loading the models', 'constants.ts', '@models', 'import types alone'],
      ['a model naming the facades’ types', 'models/a.model.ts', '@services', 'models may not import', true],
      ['a helper importing a facade', 'helpers/a.helper.ts', '@services', 'helpers may not import services'],
      [
        'an interceptor importing a facade',
        'interceptors/a.interceptor.ts',
        '@services',
        'interceptors may not import',
      ],
      [
        'a page importing the interceptors',
        'components/views/a/a.component.ts',
        '@interceptors',
        'views may not import',
      ],
    ])('Then %s is reported', (_case, file, specifier, expected, typeOnly = false) => {
      expect.assertions(2);

      const problems = violationsOf(
        [{ file, specifiers: [specifier], typeOnly: typeOnly ? [specifier] : [] }],
        aliasTargets,
      );

      expect(problems).toHaveLength(1);
      expect(problems[0]).toContain(expected);
    });
  });

  describe('When a file loads a page with import() and also imports it statically', () => {
    it('Then the static import is reported', () => {
      expect.assertions(2);
      const page = './components/views/week/week.component';

      const problems = violationsOf(
        [{ file: 'app.routes.ts', specifiers: [page, page], dynamic: [page] }],
        aliasTargets,
      );

      expect(problems).toHaveLength(2);
      expect(problems[0]).toContain('statically');
    });
  });

  describe('When the rules check the client', () => {
    it('Then every file and folder in src/app/ belongs to a module in the table', () => {
      expect.assertions(1);

      const entries = readdirSync(APP_SRC).flatMap(entry =>
        entry === 'components' ? readdirSync(join(APP_SRC, entry)).map(inner => `components/${inner}/`) : [entry],
      );

      expect(
        entries.filter(entry => !(moduleOf(entry) in MAY_IMPORT)),
        'add each to docs/architecture.md and MAY_IMPORT, or move its files',
      ).toEqual([]);
    });

    it('Then the modules the rules rely on are there, with files in them', () => {
      expect.assertions(1);

      const found = new Set(tsFiles(APP_SRC).map(file => moduleOf(appPath(file))));

      expect(MODULES_NOW.filter(module => !found.has(module))).toEqual([]);
    });

    it('Then every import follows the rules', () => {
      expect.assertions(2);

      const sources = tsFiles(APP_SRC).map(file => {
        const source = syntaxOf(file);
        return {
          file: appPath(file),
          specifiers: importsOf(source),
          typeOnly: typeOnlyImportsOf(source),
          dynamic: dynamicImportsOf(source),
        };
      });

      expect(sources.length, 'the walk found no files in src/app/').toBeGreaterThan(0);
      expect(violationsOf(sources, aliasTargets).join('\n')).toBe('');
    });
  });
});
