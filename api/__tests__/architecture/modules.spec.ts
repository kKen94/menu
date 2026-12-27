import { readdirSync } from 'node:fs';
import { posix } from 'node:path';
import { describe, expect, it } from 'vitest';
import { API_SRC, aliases, importsOf, moduleOf, srcPath, syntaxOf, tsFiles, typeOnlyImportsOf } from './_helpers.ts';

/**
 * Which modules each module may import (docs/architecture.md, "Modules"): a request goes down, never up, so a lower
 * module can be tested without the ones above it. A module not in this table is not allowed to exist. The models import
 * types alone (`import type`), which load nothing at run time: from the modules in their row, and from any library.
 */
const MAY_IMPORT: Record<string, readonly string[]> = {
  app: ['controllers', 'mcp', 'middlewares', 'models', 'constants'],
  server: ['app', 'configs', 'db', 'deps', 'helpers', 'services', 'constants'],
  openapi: ['app', 'helpers', 'models', 'constants'],
  controllers: ['services', 'mappers', 'constants'],
  mcp: ['services', 'schemas', 'mappers', 'models', 'constants'],
  schemas: ['constants'],
  middlewares: ['helpers', 'configs', 'models', 'constants'],
  services: ['repositories', 'integrations', 'helpers', 'models', 'constants', 'deps'],
  repositories: ['db', 'models', 'constants', 'deps'],
  integrations: ['helpers', 'models', 'constants', 'deps'],
  mappers: ['models', 'constants'],
  helpers: ['models', 'constants'],
  deps: ['models'],
  models: ['constants', 'db'],
  configs: ['models', 'constants'],
  db: ['models', 'constants'],
  constants: [],
};

/** The modules the skeleton already has: a rule about one of them that walks nothing fails instead of passing. */
const MODULES_NOW = [
  'app',
  'server',
  'openapi',
  'deps',
  'constants',
  'configs',
  'controllers',
  'db',
  'helpers',
  'integrations',
  'mappers',
  'mcp',
  'middlewares',
  'models',
  'repositories',
  'schemas',
  'services',
];

/** Libraries that belong to a few modules only, so swapping one later touches those modules and nothing else. */
const PACKAGE_RULES: readonly { packages: RegExp; label: string; modules: readonly string[] }[] = [
  {
    packages: /^(koa|koa-[\w-]+|@koa\/[\w-]+|routing-controllers)$/,
    label: 'Koa and routing-controllers',
    modules: ['controllers', 'middlewares', 'app', 'server', 'openapi'],
  },
  {
    packages: /^routing-controllers-openapi$/,
    label: 'routing-controllers-openapi',
    modules: ['controllers', 'openapi'],
  },
  { packages: /^class-validator-jsonschema$/, label: 'class-validator-jsonschema', modules: ['openapi'] },
  {
    packages: /^@modelcontextprotocol\/[\w-]+$/,
    label: 'the MCP SDK',
    modules: ['mcp', 'middlewares', 'app'],
  },
  {
    packages: /^(drizzle-orm|drizzle-kit|pg|pg-[\w-]+)$/,
    label: 'Drizzle and the Postgres driver',
    modules: ['repositories', 'db', 'deps', 'server'],
  },
  { packages: /^dto$/, label: 'the dto package', modules: ['controllers', 'mcp', 'mappers', 'openapi'] },
  { packages: /^zod$/, label: 'Zod', modules: ['schemas', 'mcp', 'configs'] },
  { packages: /^(winston|logform|triple-beam)$/, label: 'winston', modules: ['helpers'] },
];

interface SourceImports {
  /** The file, relative to src/, with forward slashes. */
  file: string;
  /** The module specifiers it imports. */
  specifiers: readonly string[];
  /** Those of them it imports for their types alone, with `import type`; none when left out. */
  typeOnly?: readonly string[];
}

/**
 * @param specifier - a bare import such as `drizzle-orm/node-postgres` or `@koa/router`.
 * @returns the package it comes from: `drizzle-orm`, `@koa/router`.
 */
function packageOf(specifier: string): string {
  const parts = specifier.split('/');
  return (specifier.startsWith('@') ? parts.slice(0, 2) : parts.slice(0, 1)).join('/');
}

/**
 * Checks files against the rules above.
 *
 * @param sources - each file with what it imports.
 * @param aliasTargets - each alias with the src/-relative file it stands for.
 * @returns one line per broken rule, saying what to do instead; empty when every rule holds.
 */
function violationsOf(sources: readonly SourceImports[], aliasTargets: Record<string, string>): string[] {
  const problems: string[] = [];
  for (const { file, specifiers, typeOnly = [] } of sources) {
    const from = moduleOf(file);
    const allowed = MAY_IMPORT[from];
    if (!allowed) {
      problems.push(
        `src/${file}: '${from}' is not a module of the api. Move the file into a module, or add the module to ` +
          'docs/architecture.md and to MAY_IMPORT in this spec.',
      );
      continue;
    }
    for (const specifier of specifiers) {
      if (specifier.startsWith('node:')) continue;
      let target: string | undefined;
      if (specifier.startsWith('.')) {
        const path = posix.normalize(posix.join(posix.dirname(file), specifier));
        if (path.startsWith('../')) {
          problems.push(`src/${file} imports '${specifier}', outside src/. Another package is imported by its name.`);
          continue;
        }
        target = moduleOf(path);
        if (target !== from) {
          problems.push(
            `src/${file} imports '${specifier}', in ${target}, by a relative path. Import a module through its ` +
              'alias (@services, @models…), so the module decides what it exposes.',
          );
          continue;
        }
      } else if (from === 'models' && !typeOnly.includes(specifier)) {
        problems.push(
          `src/${file} imports '${specifier}' for its values: a model only describes data, so it imports types ` +
            'alone, with `import type`, and loads nothing at run time.',
        );
        continue;
      } else if (specifier.startsWith('@') && !specifier.includes('/')) {
        const aliasTarget = aliasTargets[specifier];
        if (aliasTarget === undefined) {
          problems.push(`src/${file} imports '${specifier}', which is not an alias in api/tsconfig.json.`);
          continue;
        }
        target = moduleOf(aliasTarget);
        if (target === from) {
          problems.push(
            `src/${file} imports its own module through '${specifier}'. Import the sibling file directly ` +
              "('./other.helper.ts'): the module's barrel imports this file, so the alias makes a cycle.",
          );
          continue;
        }
      } else {
        // A model names a library's types, which load nothing: the libraries' rules are about what runs.
        if (from === 'models') continue;
        const name = packageOf(specifier);
        for (const rule of PACKAGE_RULES) {
          if (rule.packages.test(name) && !rule.modules.includes(from)) {
            problems.push(
              `src/${file} imports '${specifier}': ${rule.label} belong to ${rule.modules.join(', ')} only. ` +
                'Move this code into one of them, or wrap what it needs in a helper.',
            );
          }
        }
        continue;
      }
      if (target !== from && !allowed.includes(target)) {
        const list = allowed.length > 0 ? allowed.join(', ') : 'no other module';
        problems.push(
          `src/${file} imports '${specifier}': ${from} may not import ${target} (it may import ${list}). Move ` +
            'the shared code down to a module both may import, or pass it in as a parameter.',
        );
      }
    }
  }
  return problems;
}

describe('Given the rules on what each module of the api may import', () => {
  const aliasTargets = aliases();

  describe('When the rules check files written to pass them', () => {
    it('Then they find nothing', () => {
      expect.assertions(1);

      const problems = violationsOf(
        [
          {
            file: 'controllers/recipe.controller.ts',
            specifiers: [
              'routing-controllers',
              'routing-controllers-openapi',
              'dto',
              '@services',
              '@mappers',
              '@constants',
              './a.controller.ts',
            ],
          },
          { file: 'services/recipe.service.ts', specifiers: ['node:crypto', '@deps', '@models', '@helpers'] },
          { file: 'mcp/save-recipe.tool.ts', specifiers: ['zod', '@schemas', '@services', '@models'] },
          { file: 'schemas/recipe.schema.ts', specifiers: ['zod', '@constants'] },
          { file: 'helpers/logger.helper.ts', specifiers: ['winston', './request-context.helper.ts'] },
          { file: 'app.ts', specifiers: ['koa', '@controllers', '@middlewares'] },
          {
            file: 'openapi.ts',
            specifiers: [
              'class-validator-jsonschema',
              'dto',
              'routing-controllers',
              'routing-controllers-openapi',
              '@app',
              '@models',
            ],
          },
          {
            file: 'models/recipe.model.ts',
            specifiers: ['drizzle-orm/node-postgres', '@db', '@constants', './unit.model.ts'],
            typeOnly: ['drizzle-orm/node-postgres', '@db', '@constants'],
          },
        ],
        aliasTargets,
      );

      expect(problems).toEqual([]);
    });
  });

  describe('When the rules check files written to break them', () => {
    it.each([
      ['an import up the layers', 'services/recipe.service.ts', '@controllers', 'services may not import controllers'],
      ['a library outside its modules', 'mappers/recipe.mapper.ts', 'winston', 'winston belong to helpers only'],
      ['Koa in a service', 'services/recipe.service.ts', 'koa', 'Koa and routing-controllers belong to'],
      [
        'the contract decorators in a service',
        'services/recipe.service.ts',
        'routing-controllers-openapi',
        'routing-controllers-openapi belong to',
      ],
      [
        'the schema generator in a controller',
        'controllers/recipe.controller.ts',
        'class-validator-jsonschema',
        'class-validator-jsonschema belong to openapi only',
      ],
      ['the contract importing a service', 'openapi.ts', '@services', 'openapi may not import services'],
      ['a relative path into another module', 'models/recipe.model.ts', '../services/x.ts', 'by a relative path'],
      ['its own alias', 'helpers/a.helper.ts', '@helpers', 'imports its own module'],
      ['an alias that does not exist', 'controllers/a.controller.ts', '@nothing', 'not an alias'],
      ['a path out of src', 'services/a.service.ts', '../../../dto/src/index.ts', 'outside src/'],
      ['a file in an unknown module', 'utils/a.ts', '@models', "'utils' is not a module"],
      ['a model loading another module', 'models/recipe.model.ts', '@db', 'imports types alone'],
      ['a model loading a library', 'models/recipe.model.ts', 'drizzle-orm', 'imports types alone'],
      ['a model naming the services’ types', 'models/recipe.model.ts', '@services', 'models may not import', true],
      ['an MCP tool reaching the repositories', 'mcp/save-recipe.tool.ts', '@repositories', 'mcp may not import'],
      ['an MCP tool reaching the database', 'mcp/save-recipe.tool.ts', '@db', 'mcp may not import db'],
      ['Drizzle in an MCP tool', 'mcp/save-recipe.tool.ts', 'drizzle-orm', 'Drizzle and the Postgres driver belong to'],
      ['the MCP SDK in a service', 'services/recipe.service.ts', '@modelcontextprotocol/server', 'the MCP SDK belong'],
      ['Zod in a service', 'services/recipe.service.ts', 'zod', 'Zod belong to schemas, mcp, configs only'],
      [
        'a service reading the tools’ schemas',
        'services/recipe.service.ts',
        '@schemas',
        'services may not import schemas',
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

  describe('When the rules check the api', () => {
    it('Then every file and folder in src/ belongs to a module in the table', () => {
      expect.assertions(1);

      const unknown = readdirSync(API_SRC)
        .map(entry => moduleOf(entry))
        .filter(module => !(module in MAY_IMPORT));

      expect(unknown, 'add each to docs/architecture.md and MAY_IMPORT, or move its files').toEqual([]);
    });

    it('Then the modules the rules rely on are there, with files in them', () => {
      expect.assertions(1);

      const found = new Set(tsFiles(API_SRC).map(file => moduleOf(srcPath(file))));

      expect(MODULES_NOW.filter(module => !found.has(module))).toEqual([]);
    });

    it('Then every import follows the rules', () => {
      expect.assertions(2);

      const sources = tsFiles(API_SRC).map(file => {
        const source = syntaxOf(file);
        return { file: srcPath(file), specifiers: importsOf(source), typeOnly: typeOnlyImportsOf(source) };
      });

      expect(sources.length, 'the walk found no files in src/').toBeGreaterThan(0);
      expect(violationsOf(sources, aliasTargets).join('\n')).toBe('');
    });
  });
});
