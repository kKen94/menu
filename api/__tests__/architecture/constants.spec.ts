import { join } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { REPO_ROOT } from '../support/paths.ts';
import { repoFiles, syntaxOf } from './_helpers.ts';
import { APP_CODE, CODE_FILE, CONSTANTS_FILE, VARIABLES_BESIDE_CODE } from './_rules.ts';
import { isExported, isFixedValue, isFunctionValue, parse, unwrap } from './_syntax.ts';

// A constant has a file of its own. Beside a function it is in the file of something else, and it grows there until it
// is longer than the code that reads it. The rule is about every variable, not only about numbers and texts: a schema,
// a formatter or an instance is a constant too. It holds for the whole repo, the client, the tests and the tools
// included.

/**
 * @param statement - a statement at the top of a file.
 * @returns whether it is code: a class, a function, or something a function is given to, as in `self.fetch = …`.
 */
function isCode(statement: ts.Statement): boolean {
  if (ts.isFunctionDeclaration(statement) || ts.isClassDeclaration(statement)) return true;
  if (ts.isExportAssignment(statement)) return isFunctionValue(statement.expression);
  if (ts.isVariableStatement(statement)) {
    return statement.declarationList.declarations.some(({ initializer }) => isFunctionValue(initializer));
  }
  if (!ts.isExpressionStatement(statement) || !ts.isBinaryExpression(statement.expression)) return false;
  return isFunctionValue(statement.expression.right);
}

/**
 * @param statement - a statement at the top of a file.
 * @returns whether it exports one instance of the class above it: the one the api uses of a service, for example.
 */
function isInstanceOfItsClass(statement: ts.VariableStatement): boolean {
  const [declaration] = statement.declarationList.declarations;
  if (!isExported(statement) || declaration?.initializer === undefined) return false;
  const value = unwrap(declaration.initializer);
  return (
    ts.isNewExpression(value) &&
    statement
      .getSourceFile()
      .statements.some(other => ts.isClassDeclaration(other) && other.name?.text === value.expression.getText())
  );
}

/**
 * @param source - a file's syntax tree.
 * @returns the variables at its top, but for its functions and for the one instance of its class.
 */
function variablesAtTheTopOf(source: ts.SourceFile): ts.VariableDeclaration[] {
  return source.statements
    .filter(ts.isVariableStatement)
    .filter(statement => !isInstanceOfItsClass(statement))
    .flatMap(statement => [...statement.declarationList.declarations])
    .filter(({ initializer }) => !isFunctionValue(initializer));
}

/**
 * @param node - a piece of a spec.
 * @returns whether it is in the body of a `describe`, and not in one of its tests, hooks or functions.
 */
function isInDescribe(node: ts.Node): boolean {
  const owner = ts.findAncestor(node, ts.isFunctionLike);
  return owner !== undefined && ts.isCallExpression(owner.parent) && /^describe\b/.test(owner.parent.getText());
}

/**
 * Finds the fixed values a file gives a name to inside a function, and the lists and tables it reads where they are
 * written, as in `['ragù', 'pesto'].includes(sauce)`. In a spec only the body of a `describe` counts: the values a test
 * needs are in the test.
 *
 * @param source - the file's syntax tree.
 * @param isSpec - whether it is a spec.
 * @returns each one, as it is written.
 */
function fixedValuesInsideOf(source: ts.SourceFile, isSpec: boolean): string[] {
  const found: string[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isVariableDeclaration(node) && node.initializer && ts.findAncestor(node, ts.isFunctionLike)) {
      const isConst = (node.parent.flags & ts.NodeFlags.Const) !== 0;
      if (isConst && isFixedValue(node.initializer) && (!isSpec || isInDescribe(node))) found.push(node.name.getText());
    }
    if (!isSpec && (ts.isElementAccessExpression(node) || ts.isPropertyAccessExpression(node))) {
      const read = unwrap(node.expression);
      const isTable = ts.isObjectLiteralExpression(read) || ts.isArrayLiteralExpression(read);
      if (isTable && isFixedValue(read)) found.push(read.getText().replace(/\s+/g, ' '));
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

/**
 * Finds the constants that are not in a file of their own (docs/architecture.md).
 *
 * @param file - the file, relative to the repo's root, with forward slashes.
 * @param source - its syntax tree.
 * @returns one line per constant, saying where it goes.
 */
function misplacedConstantsOf(file: string, source: ts.SourceFile): string[] {
  const isSpec = file.endsWith('.spec.ts');
  const atTheTop = variablesAtTheTopOf(source);
  const inside = fixedValuesInsideOf(source, isSpec);
  if (isSpec) {
    const shared = [...atTheTop.map(({ name }) => name.getText()), ...inside];
    return shared.map(name => `${file} declares ${name} for its tests: what they share goes in a file of mocks/.`);
  }
  const home = APP_CODE.test(file) ? 'the constants of the app' : 'a file of constants';
  const beside = source.statements.some(isCode) ? atTheTop : [];
  const elsewhere = atTheTop.filter(
    declaration =>
      !beside.includes(declaration) &&
      APP_CODE.test(file) &&
      !CONSTANTS_FILE.test(file) &&
      declaration.initializer !== undefined &&
      isFixedValue(declaration.initializer),
  );
  return [
    ...beside.map(
      ({ name }) => `${file} declares ${name.getText()} beside its code: a constant has a file of its own.`,
    ),
    ...elsewhere.map(({ name }) => `${file} declares the fixed value ${name.getText()}: it goes in ${home}.`),
    ...inside.map(name => `${file} has the fixed value ${name} inside a function: it goes in ${home}.`),
  ];
}

describe('Given the rule that a constant has a file of its own', () => {
  describe('When it checks files written to pass it', () => {
    it.each([
      ['api/src/constants.ts', 'export const CONSTANTS = { PAGE_SIZE: 20 } as const;'],
      ['client/src/app/constants.ts', "export const CONSTANTS = { ICONS: { pot: 'M8 12' } } as const;"],
      ['api/src/schemas/recipe.schema.ts', 'export const recipeSchema = z.object({ name: z.string() });'],
      [
        'api/src/services/recipe.service.ts',
        'export class RecipeService {}\nexport const recipeService = new RecipeService();',
      ],
      [
        'client/src/app/interceptors/release.interceptor.ts',
        'export const releaseInterceptor: HttpInterceptorFn = (request, next) => next(request);',
      ],
      ['client/src/app/helpers/clock.helper.ts', "export const CLOCK = new InjectionToken<() => Date>('CLOCK');"],
      [
        'api/src/helpers/days.helper.ts',
        'export function daysOf(from: Date): string[] { const days: string[] = []; const { DAYS } = CONSTANTS; return days; }',
      ],
      ['api/__tests__/mocks/recipe.mock.ts', "export const SOUP = { id: 'soup', title: 'Soup' };"],
      [
        'api/__tests__/recipe.spec.ts',
        "describe('a', () => { const app = createApp(); it('b', () => { const id = 'soup'; app.find(id); }); });",
      ],
    ])('Then %s passes', (file, text) => {
      expect.assertions(1);

      expect(misplacedConstantsOf(file, parse(text))).toEqual([]);
    });
  });

  describe('When it checks files written to break it', () => {
    it.each([
      [
        'a schema beside the function that reads it',
        'api/src/configs/environment.config.ts',
        'const environmentSchema = z.object({ PORT: z.string() });\nexport function load(): void { environmentSchema.parse(1); }',
        'declares environmentSchema beside its code',
      ],
      [
        'a formatter beside a function',
        'client/src/app/helpers/days.helper.ts',
        "const ROME_DATE = new Intl.DateTimeFormat('en-US');\nexport function today(): string { return ROME_DATE.format(); }",
        'declares ROME_DATE beside its code',
      ],
      [
        'an instance beside a function',
        'api/src/helpers/logger.helper.ts',
        'export const logger = createLogger();\nexport function configureLogger(): void {}',
        'declares logger beside its code',
      ],
      [
        'a number above a class',
        'api/src/controllers/recipe.controller.ts',
        'const PAGE_SIZE = 20;\nexport class RecipeController {}',
        'declares PAGE_SIZE beside its code',
      ],
      [
        'a list beside an arrow function',
        'client/src/app/app.routes.ts',
        'export const APP_ROUTES = [homeRoute()];\nconst homeRoute = (): Route => ({});',
        'declares APP_ROUTES beside its code',
      ],
      [
        'a state beside a function',
        'api/src/helpers/count.helper.ts',
        'let last = 0;\nexport function next(): number { return ++last; }',
        'declares last beside its code',
      ],
      [
        'a limit beside a function given to the browser',
        'client/public/worker.js',
        'const LIMIT_MS = 3000;\nself.fetch = request => ask(request, LIMIT_MS);',
        'declares LIMIT_MS beside its code',
      ],
      ['a pattern beside a function of the tools', 'scripts/a.mjs', 'const A = /a/;\nfunction b() {}', 'declares A'],
      [
        'a table beside a function the tests share',
        'api/__tests__/support/a.ts',
        "const NAMES = ['a'];\nexport function namesOf(): string[] { return NAMES; }",
        'declares NAMES beside its code',
      ],
      [
        'a fixed value alone, outside the constants',
        'api/src/db/pool.db.ts',
        'export const POOL_SIZE = 5;',
        'the fixed value POOL_SIZE: it goes in the constants of the app',
      ],
      [
        'a fixed value alone, in a file of the same name in a folder',
        'client/src/app/helpers/constants.ts',
        "export const ICONS = { pot: 'M8 12' };",
        'the fixed value ICONS: it goes in the constants of the app',
      ],
      [
        'a number inside a function',
        'api/src/db/pool.db.ts',
        'export function poolSize(): number { const size = 5; return size; }',
        'the fixed value size inside a function: it goes in the constants of the app',
      ],
      [
        'a table made with a name of the function',
        'api/__tests__/support/build.ts',
        "export function build(): object { let page; page = 'x'; const files = { index: `a${1}`, main: 'b' }; return files; }",
        'the fixed value files inside a function: it goes in a file of constants',
      ],
      [
        'a table read where it is written',
        'client/src/app/helpers/words.helper.ts',
        "export function wordOf(unit: string): string { return { g: 'grammi', ml: 'millilitri' }[unit]; }",
        "{ g: 'grammi', ml: 'millilitri' } inside a function",
      ],
      [
        'a list asked where it is written',
        'api/src/helpers/sauce.helper.ts',
        "export function isRed(sauce: string): boolean { return ['ragù', 'sugo'].includes(sauce); }",
        "['ragù', 'sugo'] inside a function",
      ],
      [
        'a value at the top of a spec, even one made as it runs',
        'api/__tests__/integrations/web-push.integration.spec.ts',
        'const PHONE = { p256dh: generateVAPIDKeys().publicKey };',
        'declares PHONE for its tests: what they share goes in a file of mocks/',
      ],
      [
        'a fixed value in the body of a describe',
        'api/__tests__/helpers/shopping-items.helper.spec.ts',
        "describe('a', () => { const BREAD = { name: 'Bread', aisle: null }; it('b', () => read(BREAD)); });",
        'declares BREAD for its tests',
      ],
    ])('Then %s is reported', (_case, file, text, expected) => {
      expect.assertions(2);

      const problems = misplacedConstantsOf(file, parse(text));

      expect(problems).toHaveLength(1);
      expect(problems[0]).toContain(expected);
    });

    it('Then a value made from another fixed value is reported with it', () => {
      expect.assertions(1);

      const text = 'export const STATEMENT_MS = 15_000;\nexport const QUERY_MS = STATEMENT_MS + 1_000;';

      expect(misplacedConstantsOf('api/src/db/pool.db.ts', parse(text))).toHaveLength(2);
    });
  });

  describe('When it checks the repo', () => {
    const files = repoFiles().filter(file => CODE_FILE.test(file));
    const problemsOf = (file: string): string[] => misplacedConstantsOf(file, syntaxOf(join(REPO_ROOT, file)));

    it('Then every constant has a file of its own', () => {
      expect.assertions(2);

      const workspaces = new Set(files.map(file => file.split('/')[0]));

      expect([...workspaces], 'the walk leaves out a workspace').toEqual(
        expect.arrayContaining(['api', 'client', 'dto']),
      );
      expect(
        files
          .filter(file => !(file in VARIABLES_BESIDE_CODE))
          .flatMap(problemsOf)
          .join('\n'),
      ).toBe('');
    });

    it.each(Object.keys(VARIABLES_BESIDE_CODE))('Then %s still needs to be left out', file => {
      expect.assertions(2);

      expect(files, 'the file is gone: take it out of VARIABLES_BESIDE_CODE').toContain(file);
      expect(problemsOf(file), 'the rule finds nothing in it: take it out of VARIABLES_BESIDE_CODE').not.toEqual([]);
    });
  });
});
