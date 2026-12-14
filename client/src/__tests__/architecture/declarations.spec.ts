import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { APP_SRC, appPath, moduleOf, syntaxOf, tsFiles } from './_helpers';

/** The modules whose files may be classes: the components, the facades, the shell; and the models, for errors. */
const CLASS_MODULES: readonly string[] = ['models', 'views', 'utils', 'services', 'app'];

/**
 * Finds the declarations a file makes outside their place (docs/architecture.md): interfaces, types and enums describe
 * data, so they live in models/ and nowhere else, never at the top of the component or the facade that uses them;
 * classes live in models/ and in the modules whose files are classes.
 *
 * @param file - the file, relative to src/app/.
 * @param source - its syntax tree.
 * @returns one line per declaration out of place, saying where it goes.
 */
function misplacedDeclarationsOf(file: string, source: ts.SourceFile): string[] {
  const module = moduleOf(file);
  const problems: string[] = [];
  const visit = (node: ts.Node): void => {
    if (module !== 'models' && ts.isInterfaceDeclaration(node)) {
      problems.push(
        `src/app/${file} declares the interface ${node.name.text}: move it to a file of its own in models/.`,
      );
    } else if (module !== 'models' && ts.isTypeAliasDeclaration(node)) {
      problems.push(`src/app/${file} declares the type ${node.name.text}: move it to a file of its own in models/.`);
    } else if (module !== 'models' && ts.isEnumDeclaration(node)) {
      problems.push(`src/app/${file} declares the enum ${node.name.text}: move it to a file of its own in models/.`);
    } else if ((ts.isClassDeclaration(node) || ts.isClassExpression(node)) && !CLASS_MODULES.includes(module)) {
      problems.push(
        `src/app/${file} declares the class ${node.name?.text ?? '(unnamed)'}: classes live in ` +
          `${CLASS_MODULES.join(', ')}; data goes to models/.`,
      );
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return problems;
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

describe('Given the rules on where each declaration lives', () => {
  describe('When the rules check files written to pass them', () => {
    it.each([
      ['models/nav-link.model.ts', 'export interface NavLink { path: string }'],
      ['models/theme-mode.type.ts', "export type ThemeMode = 'auto' | 'light' | 'dark';"],
      ['models/unit.enum.ts', "export enum Unit { Gram = 'g' }"],
      ['models/api-error.model.ts', 'export class ApiError extends Error {}'],
      ['components/views/today/today.component.ts', 'export class TodayComponent {}'],
      ['components/utils/icon/icon.component.ts', 'export class IconComponent {}'],
      ['services/theme.service.ts', 'export class ThemeService {}'],
      ['app.component.ts', 'export class AppComponent {}'],
      ['helpers/days.helper.ts', 'export function romeDayOf(moment: Date): string { return moment.toISOString(); }'],
    ])('Then %s passes', (file, text) => {
      expect.assertions(1);

      expect(misplacedDeclarationsOf(file, parse(text))).toEqual([]);
    });
  });

  describe('When the rules check files written to break them', () => {
    it.each([
      ['an interface in a component', 'components/views/a/a.component.ts', 'interface Row { id: string }', 'Row'],
      ['a type in a facade', 'services/a.service.ts', "type Status = 'up' | 'down';", 'type Status'],
      ['a type inside a function', 'helpers/a.helper.ts', 'function f(): void { type Local = string; }', 'type Local'],
      ['an enum in the constants', 'constants.ts', 'enum Level { Low }', 'enum Level'],
      ['an interface in the shell', 'app.component.ts', 'interface Link { path: string }', 'interface Link'],
      ['a class in a helper', 'helpers/clock.helper.ts', 'export class Clock {}', 'class Clock'],
      ['a class in an interceptor', 'interceptors/a.interceptor.ts', 'const Holder = class {};', 'class (unnamed)'],
    ])('Then %s is reported', (_case, file, text, expected) => {
      expect.assertions(2);

      const problems = misplacedDeclarationsOf(file, parse(text));

      expect(problems).toHaveLength(1);
      expect(problems[0]).toContain(expected);
    });
  });

  describe('When the rules check the client', () => {
    it('Then every interface, type, enum and class is in its place', () => {
      expect.assertions(2);

      const files = tsFiles(APP_SRC);
      const problems = files.flatMap(file => misplacedDeclarationsOf(appPath(file), syntaxOf(file)));

      expect(files.length, 'the walk found no files in src/app/').toBeGreaterThan(0);
      expect(problems.join('\n')).toBe('');
    });
  });
});
