import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { API_SRC, moduleOf, srcPath, syntaxOf, tsFiles } from './_helpers.ts';

/**
 * The files that hold one unit each, known by their suffix. A unit file holds its unit alone: a utility function goes in
 * helpers/, a fixed value in constants.ts, a type in models/ (docs/architecture.md). An MCP tool, a service, a
 * repository or an integration also exports the one instance the api uses.
 */
const UNITS: readonly { suffix: string; kind: string; shape: 'class' | 'function'; instance: boolean }[] = [
  { suffix: '.controller.ts', kind: 'controller', shape: 'class', instance: false },
  { suffix: '.tool.ts', kind: 'MCP tool', shape: 'class', instance: true },
  { suffix: '.service.ts', kind: 'service', shape: 'class', instance: true },
  { suffix: '.repository.ts', kind: 'repository', shape: 'class', instance: true },
  { suffix: '.integration.ts', kind: 'integration', shape: 'class', instance: true },
  { suffix: '.middleware.ts', kind: 'middleware', shape: 'function', instance: false },
];

/** The file that starts the api: the function that runs the start is its own. */
const ENTRY_FILE = 'server.ts';

/**
 * @param file - a file, relative to src/.
 * @returns whether it holds a unit: a controller, an MCP tool, a service, a repository, an integration or a middleware.
 */
function isUnitFile(file: string): boolean {
  return UNITS.some(({ suffix }) => file.endsWith(suffix));
}

/**
 * @param statement - a statement at the top of a file.
 * @returns whether it is exported.
 */
function isExported(statement: ts.Statement): boolean {
  if (!ts.canHaveModifiers(statement)) return false;
  return (ts.getModifiers(statement) ?? []).some(modifier => modifier.kind === ts.SyntaxKind.ExportKeyword);
}

/**
 * @param expression - an expression, such as a variable's first value.
 * @returns the same expression without the parentheses, `as`, `satisfies` and `!` around it.
 */
function unwrap(expression: ts.Expression): ts.Expression {
  let current = expression;
  while (
    ts.isParenthesizedExpression(current) ||
    ts.isAsExpression(current) ||
    ts.isSatisfiesExpression(current) ||
    ts.isTypeAssertionExpression(current) ||
    ts.isNonNullExpression(current)
  ) {
    current = current.expression;
  }
  return current;
}

/**
 * @param expression - a variable's first value.
 * @returns whether it is a function: an arrow function or a function expression.
 */
function isFunctionValue(expression: ts.Expression): boolean {
  const value = unwrap(expression);
  return ts.isArrowFunction(value) || ts.isFunctionExpression(value);
}

/**
 * Whether a value is fixed when the file is written: a literal, or an array, an object, a sum or a template made of
 * fixed values alone. An instance (`new …`), a call's result or a function is not.
 *
 * @param expression - a variable's first value.
 * @param fixed - the fixed values the file declares above it, by name.
 * @returns whether the value is fixed.
 */
function isFixedValue(expression: ts.Expression, fixed: ReadonlySet<string>): boolean {
  const value = unwrap(expression);
  if (ts.isLiteralExpression(value)) return true;
  if ([ts.SyntaxKind.TrueKeyword, ts.SyntaxKind.FalseKeyword, ts.SyntaxKind.NullKeyword].includes(value.kind)) {
    return true;
  }
  if (ts.isIdentifier(value)) return fixed.has(value.text);
  if (ts.isPrefixUnaryExpression(value)) return isFixedValue(value.operand, fixed);
  if (ts.isBinaryExpression(value)) return isFixedValue(value.left, fixed) && isFixedValue(value.right, fixed);
  if (ts.isTemplateExpression(value)) return value.templateSpans.every(span => isFixedValue(span.expression, fixed));
  if (ts.isArrayLiteralExpression(value)) return value.elements.every(element => isFixedValue(element, fixed));
  if (ts.isObjectLiteralExpression(value)) {
    return value.properties.every(
      property =>
        (ts.isPropertyAssignment(property) && isFixedValue(property.initializer, fixed)) ||
        (ts.isShorthandPropertyAssignment(property) && fixed.has(property.name.text)),
    );
  }
  return false;
}

/**
 * @param statement - a statement at the top of a unit file.
 * @param shape - what the unit is: a class, or a function.
 * @returns the unit's name when the statement declares a unit of that shape; nothing otherwise.
 */
function unitNameOf(statement: ts.Statement, shape: 'class' | 'function'): string | undefined {
  if (shape === 'class') return ts.isClassDeclaration(statement) ? statement.name?.text : undefined;
  if (ts.isFunctionDeclaration(statement)) return statement.name?.text;
  if (!ts.isVariableStatement(statement) || statement.declarationList.declarations.length !== 1) return undefined;
  const [declaration] = statement.declarationList.declarations;
  const isFunction = declaration?.initializer !== undefined && isFunctionValue(declaration.initializer);
  return isFunction && ts.isIdentifier(declaration.name) ? declaration.name.text : undefined;
}

/**
 * @param statement - a statement at the top of a unit file.
 * @param unit - the name of the file's class.
 * @returns whether it exports an instance of that class, made with `new`.
 */
function isInstanceOf(statement: ts.Statement, unit: string): boolean {
  if (!isExported(statement) || !ts.isVariableStatement(statement)) return false;
  const { declarations } = statement.declarationList;
  const initializer = declarations.length === 1 ? declarations[0]?.initializer : undefined;
  if (initializer === undefined) return false;
  const value = unwrap(initializer);
  return ts.isNewExpression(value) && ts.isIdentifier(value.expression) && value.expression.text === unit;
}

/**
 * Says what a statement declares, and where that kind of thing lives.
 *
 * @param statement - a statement at the top of a file.
 * @returns what it is (`the function slug`) and where it goes (`utility functions go in helpers/`).
 */
function placeOf(statement: ts.Statement): { what: string; where: string } {
  const helpers = 'utility functions go in helpers/';
  if (ts.isFunctionDeclaration(statement)) {
    return { what: `the function ${statement.name?.text ?? '(unnamed)'}`, where: helpers };
  }
  if (ts.isVariableStatement(statement)) {
    const names = statement.declarationList.declarations.map(({ name }) => name.getText()).join(', ');
    const initializer = statement.declarationList.declarations[0]?.initializer;
    if (initializer !== undefined && isFunctionValue(initializer))
      return { what: `the function ${names}`, where: helpers };
    if (initializer !== undefined && isFixedValue(initializer, new Set())) {
      return { what: `the fixed value ${names}`, where: 'fixed values go in CONSTANTS, in constants.ts' };
    }
    return { what: `the variable ${names}`, where: 'it goes in the file of what it is' };
  }
  if (ts.isInterfaceDeclaration(statement))
    return { what: `the interface ${statement.name.text}`, where: 'types go in models/' };
  if (ts.isTypeAliasDeclaration(statement))
    return { what: `the type ${statement.name.text}`, where: 'types go in models/' };
  if (ts.isEnumDeclaration(statement)) return { what: `the enum ${statement.name.text}`, where: 'types go in models/' };
  if (ts.isClassDeclaration(statement)) {
    return {
      what: `the class ${statement.name?.text ?? '(unnamed)'}`,
      where: 'a file holds one class; data goes in models/',
    };
  }
  return {
    what: `the statement '${statement.getText().split('\n')[0] ?? ''}'`,
    where: 'it goes in the file of what it does',
  };
}

/**
 * Finds what a unit file declares besides its unit (docs/architecture.md): a controller, an MCP tool, a service, a
 * repository or a middleware holds itself alone, plus, for a tool, a service or a repository, the one instance the api
 * uses.
 *
 * @param file - the file, relative to src/.
 * @param source - its syntax tree.
 * @returns one line per statement out of place, saying where it goes; a line too when the unit is missing.
 */
function misplacedNeighboursOf(file: string, source: ts.SourceFile): string[] {
  const unit = UNITS.find(({ suffix }) => file.endsWith(suffix));
  if (!unit) return [];
  const problems: string[] = [];
  let name: string | undefined;
  let instance = false;
  for (const statement of source.statements) {
    if (ts.isImportDeclaration(statement)) continue;
    if (name === undefined && isExported(statement)) {
      name = unitNameOf(statement, unit.shape);
      if (name !== undefined) continue;
    }
    if (name !== undefined && unit.instance && !instance && isInstanceOf(statement, name)) {
      instance = true;
      continue;
    }
    const { what, where } = placeOf(statement);
    problems.push(`src/${file} declares ${what} beside its ${unit.kind}: ${where}.`);
  }
  if (name === undefined) {
    problems.push(`src/${file} exports no ${unit.kind} ${unit.shape}: a ${unit.kind} file holds its ${unit.kind}.`);
  }
  return problems;
}

/**
 * Finds the fixed values a file declares outside constants.ts (docs/architecture.md): every fixed value is in
 * CONSTANTS, even one a single file reads. A unit file's are found by the rule on units.
 *
 * @param file - the file, relative to src/.
 * @param source - its syntax tree.
 * @returns one line per fixed value out of place.
 */
function misplacedFixedValuesOf(file: string, source: ts.SourceFile): string[] {
  if (file === 'constants.ts' || isUnitFile(file)) return [];
  const fixed = new Set<string>();
  const problems: string[] = [];
  for (const statement of source.statements) {
    if (!ts.isVariableStatement(statement) || (statement.declarationList.flags & ts.NodeFlags.Const) === 0) continue;
    for (const { name, initializer } of statement.declarationList.declarations) {
      if (!ts.isIdentifier(name) || initializer === undefined || !isFixedValue(initializer, fixed)) continue;
      fixed.add(name.text);
      problems.push(
        `src/${file} declares the fixed value ${name.text}: fixed values go in CONSTANTS, in constants.ts.`,
      );
    }
  }
  return problems;
}

/**
 * Finds the functions a file declares for its own use outside helpers/ (docs/architecture.md): such a function is a
 * utility, and utilities live in helpers/. server.ts keeps the function that runs the start. A unit file's are found by
 * the rule on units.
 *
 * @param file - the file, relative to src/.
 * @param source - its syntax tree.
 * @returns one line per function out of place.
 */
function misplacedFunctionsOf(file: string, source: ts.SourceFile): string[] {
  if (moduleOf(file) === 'helpers' || file === ENTRY_FILE || isUnitFile(file)) return [];
  const names = source.statements.flatMap(statement => {
    if (isExported(statement)) return [];
    if (ts.isFunctionDeclaration(statement)) return [statement.name?.text ?? '(unnamed)'];
    if (!ts.isVariableStatement(statement)) return [];
    return statement.declarationList.declarations
      .filter(({ initializer }) => initializer !== undefined && isFunctionValue(initializer))
      .map(({ name }) => name.getText());
  });
  return names.map(
    name => `src/${file} declares the function ${name} for its own use: utility functions go in helpers/.`,
  );
}

/**
 * Parses a file written for a case.
 *
 * @param text - the file's code.
 * @returns its syntax tree.
 */
function parse(text: string): ts.SourceFile {
  return ts.createSourceFile('case.ts', text, ts.ScriptTarget.Latest, true);
}

describe('Given the rules on what the top of a file holds', () => {
  describe('When the rule on units checks files written to pass it', () => {
    it.each([
      ['controllers/recipe.controller.ts', "@JsonController('/recipes')\nexport class RecipeController {}"],
      [
        'mcp/save-recipe.tool.ts',
        'export class SaveRecipeTool { readonly inputSchema = z.object({}); }\n' +
          'export const saveRecipeTool = new SaveRecipeTool();',
      ],
      [
        'services/recipe.service.ts',
        'export class RecipeService {}\nexport const recipeService = new RecipeService();',
      ],
      ['repositories/recipe.repository.ts', 'export class RecipeRepository {}'],
      ['middlewares/timing.middleware.ts', 'export async function timingMiddleware(): Promise<void> {}'],
      ['middlewares/arrow.middleware.ts', 'export const arrowMiddleware = async (): Promise<void> => {};'],
    ])('Then %s passes', (file, text) => {
      expect.assertions(1);

      expect(misplacedNeighboursOf(file, parse(text))).toEqual([]);
    });
  });

  describe('When the rule on units checks files written to break it', () => {
    it.each([
      [
        'a utility function beside a service',
        'services/recipe.service.ts',
        'function slug(name: string): string { return name; }\nexport class RecipeService {}',
        'the function slug beside its service: utility functions go in helpers/',
      ],
      [
        'a fixed value above a controller',
        'controllers/recipe.controller.ts',
        'const PAGE_SIZE = 20;\nexport class RecipeController {}',
        'the fixed value PAGE_SIZE beside its controller: fixed values go in CONSTANTS',
      ],
      [
        'a schema above an MCP tool',
        'mcp/save-recipe.tool.ts',
        'const INPUT = z.object({});\nexport class SaveRecipeTool {}\nexport const saveRecipeTool = new SaveRecipeTool();',
        'the variable INPUT beside its MCP tool',
      ],
      [
        'a type above a repository',
        'repositories/recipe.repository.ts',
        'type Row = { id: string };\nexport class RecipeRepository {}',
        'the type Row beside its repository: types go in models/',
      ],
      [
        'a function under a middleware',
        'middlewares/error.middleware.ts',
        'export async function errorMiddleware(): Promise<void> {}\nconst unanswered = (): Error => new Error();',
        'the function unanswered beside its middleware',
      ],
      [
        'a variable beside a service',
        'services/recipe.service.ts',
        'export class RecipeService {}\nexport const cache = new Map();',
        'the variable cache beside its service',
      ],
      [
        'an instance of a controller',
        'controllers/recipe.controller.ts',
        'export class RecipeController {}\nexport const recipeController = new RecipeController();',
        'the variable recipeController beside its controller',
      ],
      [
        'a service file without its service',
        'services/recipe.service.ts',
        '// Nothing yet.',
        'exports no service class',
      ],
    ])('Then %s is reported', (_case, file, text, expected) => {
      expect.assertions(2);

      const problems = misplacedNeighboursOf(file, parse(text));

      expect(problems).toHaveLength(1);
      expect(problems[0]).toContain(expected);
    });
  });

  describe('When the rule on fixed values checks files written to pass it', () => {
    it.each([
      ['constants.ts', 'export const CONSTANTS = { PAGE_SIZE: 20 } as const;'],
      ['helpers/logger.helper.ts', "export const logger = createLogger({ level: 'info' });"],
      ['app.ts', 'export const ROUTING_OPTIONS = { controllers: CONTROLLERS, routePrefix: CONSTANTS.API_PREFIX };'],
      ['db/database.db.ts', 'export function poolSize(): number { const size = 5; return size; }'],
    ])('Then %s passes', (file, text) => {
      expect.assertions(1);

      expect(misplacedFixedValuesOf(file, parse(text))).toEqual([]);
    });
  });

  describe('When the rule on fixed values checks files written to break it', () => {
    it.each([
      ['a number in the db module', 'db/database.db.ts', 'const POOL_SIZE = 5;', 'POOL_SIZE'],
      ['a negative number in a helper', 'helpers/a.helper.ts', 'const OFFSET = -1;', 'OFFSET'],
      ['a pattern in a helper', 'helpers/a.helper.ts', 'export const SLUG = /^[a-z-]+$/;', 'SLUG'],
      ['a list of objects in the contract', 'openapi.ts', "const TAGS = [{ name: 'Health' }] as const;", 'TAGS'],
      ['a template in a config', 'configs/a.config.ts', 'const KEY = `menu.theme`;', 'KEY'],
    ])('Then %s is reported', (_case, file, text, expected) => {
      expect.assertions(2);

      const problems = misplacedFixedValuesOf(file, parse(text));

      expect(problems).toHaveLength(1);
      expect(problems[0]).toContain(`the fixed value ${expected}: fixed values go in CONSTANTS, in constants.ts`);
    });

    it('Then a value made from another fixed value is reported too', () => {
      expect.assertions(1);

      const text = 'const STATEMENT_TIMEOUT_MS = 15_000;\nconst QUERY_TIMEOUT_MS = STATEMENT_TIMEOUT_MS + 1_000;';

      expect(misplacedFixedValuesOf('db/database.db.ts', parse(text)).join('\n')).toContain('QUERY_TIMEOUT_MS');
    });
  });

  describe('When the rule on functions checks files written to pass it', () => {
    it.each([
      [
        'helpers/days.helper.ts',
        'function pad(n: number): string { return String(n); }\nexport function day(n: number): string { return pad(n); }',
      ],
      ['server.ts', 'async function start(): Promise<void> {}\nvoid start();'],
      ['db/database.db.ts', 'export function createDatabase(): void {}'],
    ])('Then %s passes', (file, text) => {
      expect.assertions(1);

      expect(misplacedFunctionsOf(file, parse(text))).toEqual([]);
    });
  });

  describe('When the rule on functions checks files written to break it', () => {
    it.each([
      [
        'a function of the db module',
        'db/database.db.ts',
        'function poolOf(): void {}\nexport function createDatabase(): void { poolOf(); }',
        'poolOf',
      ],
      [
        'an arrow function in a mapper',
        'mappers/recipe.mapper.ts',
        'const round = (n: number): number => Math.round(n);\nexport function toRecipeDto(): void {}',
        'round',
      ],
      [
        'a function of the contract',
        'openapi.ts',
        'function tagsOf(): string[] { return []; }\nexport function createOpenApiDocument(): void {}',
        'tagsOf',
      ],
    ])('Then %s is reported', (_case, file, text, expected) => {
      expect.assertions(2);

      const problems = misplacedFunctionsOf(file, parse(text));

      expect(problems).toHaveLength(1);
      expect(problems[0]).toContain(`the function ${expected} for its own use: utility functions go in helpers/`);
    });
  });

  describe('When the rules check the api', () => {
    const files = tsFiles(API_SRC);

    it('Then every controller, service, repository and middleware file holds its unit alone', () => {
      expect.assertions(2);

      const problems = files.flatMap(file => misplacedNeighboursOf(srcPath(file), syntaxOf(file)));

      expect(files.filter(file => isUnitFile(srcPath(file))).length, 'the walk found no unit files').toBeGreaterThan(0);
      expect(problems.join('\n')).toBe('');
    });

    it('Then every fixed value is in constants.ts', () => {
      expect.assertions(2);

      const problems = files.flatMap(file => misplacedFixedValuesOf(srcPath(file), syntaxOf(file)));

      expect(files.length, 'the walk found no files in src/').toBeGreaterThan(0);
      expect(problems.join('\n')).toBe('');
    });

    it('Then every function a file keeps for itself is in helpers/', () => {
      expect.assertions(2);

      const problems = files.flatMap(file => misplacedFunctionsOf(srcPath(file), syntaxOf(file)));

      expect(files.length, 'the walk found no files in src/').toBeGreaterThan(0);
      expect(problems.join('\n')).toBe('');
    });
  });
});
