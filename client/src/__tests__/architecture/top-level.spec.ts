import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { APP_SRC } from '../support/paths';
import { appPath, moduleOf, syntaxOf, tsFiles } from './_helpers';
import { UNITS } from './_rules';

/**
 * @param file - a file, relative to src/app/.
 * @returns whether it holds a unit: a component, a service or an interceptor.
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
 * Says what a statement declares, and where that kind of thing lives.
 *
 * @param statement - a statement at the top of a file.
 * @returns what it is (`the function labelOf`) and where it goes (`utility functions go in helpers/`).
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
 * Finds what a unit file declares besides its unit (docs/architecture.md): a component, a service or an interceptor
 * holds itself alone.
 *
 * @param file - the file, relative to src/app/.
 * @param source - its syntax tree.
 * @returns one line per statement out of place, saying where it goes; a line too when the unit is missing.
 */
function misplacedNeighboursOf(file: string, source: ts.SourceFile): string[] {
  const unit = UNITS.find(({ suffix }) => file.endsWith(suffix));
  if (!unit) return [];
  const problems: string[] = [];
  let name: string | undefined;
  for (const statement of source.statements) {
    if (ts.isImportDeclaration(statement)) continue;
    if (name === undefined && isExported(statement)) {
      name = unitNameOf(statement, unit.shape);
      if (name !== undefined) continue;
    }
    const { what, where } = placeOf(statement);
    problems.push(`src/app/${file} declares ${what} beside its ${unit.kind}: ${where}.`);
  }
  if (name === undefined) {
    problems.push(`src/app/${file} exports no ${unit.kind} ${unit.shape}: a ${unit.kind} file holds its ${unit.kind}.`);
  }
  return problems;
}

/**
 * Finds the functions a file declares for its own use outside helpers/ (docs/architecture.md): such a function is a
 * utility, and utilities live in helpers/. A unit file's are found by the rule on units.
 *
 * @param file - the file, relative to src/app/.
 * @param source - its syntax tree.
 * @returns one line per function out of place.
 */
function misplacedFunctionsOf(file: string, source: ts.SourceFile): string[] {
  if (moduleOf(file) === 'helpers' || isUnitFile(file)) return [];
  const names = source.statements.flatMap(statement => {
    if (isExported(statement)) return [];
    if (ts.isFunctionDeclaration(statement)) return [statement.name?.text ?? '(unnamed)'];
    if (!ts.isVariableStatement(statement)) return [];
    return statement.declarationList.declarations
      .filter(({ initializer }) => initializer !== undefined && isFunctionValue(initializer))
      .map(({ name }) => name.getText());
  });
  return names.map(
    name => `src/app/${file} declares the function ${name} for its own use: utility functions go in helpers/.`,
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
      [
        'components/views/recipes/recipes.component.ts',
        "@Component({ selector: 'app-recipes', template: '' })\nexport class RecipesComponent {}",
      ],
      ['services/recipe.service.ts', "@Injectable({ providedIn: 'root' })\nexport class RecipeService {}"],
      [
        'interceptors/auth.interceptor.ts',
        'export const authInterceptor: HttpInterceptorFn = (request, next) => next(request);',
      ],
      ['app.component.ts', 'export class AppComponent {}'],
    ])('Then %s passes', (file, text) => {
      expect.assertions(1);

      expect(misplacedNeighboursOf(file, parse(text))).toEqual([]);
    });
  });

  describe('When the rule on units checks files written to break it', () => {
    it.each([
      [
        'a utility function under an interceptor',
        'interceptors/error.interceptor.ts',
        'export const errorInterceptor: HttpInterceptorFn = (request, next) => next(request);\n' +
          'function toApiError(error: unknown): unknown { return error; }',
        'the function toApiError beside its interceptor: utility functions go in helpers/',
      ],
      [
        'a fixed value above a component',
        'components/views/recipes/recipes.component.ts',
        'const PAGE_SIZE = 20;\nexport class RecipesComponent {}',
        'the fixed value PAGE_SIZE beside its component: fixed values go in CONSTANTS',
      ],
      [
        'an interface above a service',
        'services/recipe.service.ts',
        'interface Row { id: string }\nexport class RecipeService {}',
        'the interface Row beside its service: types go in models/',
      ],
      [
        'an arrow function under a component',
        'components/utils/tab-bar/tab-bar.component.ts',
        'export class TabBarComponent {}\nconst labelOf = (path: string): string => path;',
        'the function labelOf beside its component',
      ],
      [
        'an instance beside a service',
        'services/theme.service.ts',
        'export class ThemeService {}\nexport const theme = new ThemeService();',
        'the variable theme beside its service',
      ],
      [
        'a component file without its component',
        'components/utils/icon/icon.component.ts',
        '// Nothing yet.',
        'exports no component class',
      ],
    ])('Then %s is reported', (_case, file, text, expected) => {
      expect.assertions(2);

      const problems = misplacedNeighboursOf(file, parse(text));

      expect(problems).toHaveLength(1);
      expect(problems[0]).toContain(expected);
    });
  });

  describe('When the rule on functions checks files written to pass it', () => {
    it.each([
      [
        'helpers/days.helper.ts',
        'function pad(n: number): string { return String(n); }\nexport function day(n: number): string { return pad(n); }',
      ],
      ['app.config.ts', 'export function provideMenu(): void {}'],
    ])('Then %s passes', (file, text) => {
      expect.assertions(1);

      expect(misplacedFunctionsOf(file, parse(text))).toEqual([]);
    });
  });

  describe('When the rule on functions checks files written to break it', () => {
    it.each([
      [
        'a function of the routes file',
        'app.routes.ts',
        'function lazy(): void {}\nexport const APP_ROUTES = [];',
        'lazy',
      ],
      [
        'an arrow function of the config',
        'app.config.ts',
        'const provideAll = (): void => undefined;\nexport const APP_CONFIG = {};',
        'provideAll',
      ],
    ])('Then %s is reported', (_case, file, text, expected) => {
      expect.assertions(2);

      const problems = misplacedFunctionsOf(file, parse(text));

      expect(problems).toHaveLength(1);
      expect(problems[0]).toContain(`the function ${expected} for its own use: utility functions go in helpers/`);
    });
  });

  describe('When the rules check the client', () => {
    const files = tsFiles(APP_SRC);

    it('Then every component, service and interceptor file holds its unit alone', () => {
      expect.assertions(2);

      const problems = files.flatMap(file => misplacedNeighboursOf(appPath(file), syntaxOf(file)));

      expect(files.filter(file => isUnitFile(appPath(file))).length, 'the walk found no unit files').toBeGreaterThan(0);
      expect(problems.join('\n')).toBe('');
    });

    it('Then every function a file keeps for itself is in helpers/', () => {
      expect.assertions(2);

      const problems = files.flatMap(file => misplacedFunctionsOf(appPath(file), syntaxOf(file)));

      expect(files.length, 'the walk found no files in src/app/').toBeGreaterThan(0);
      expect(problems.join('\n')).toBe('');
    });
  });
});
