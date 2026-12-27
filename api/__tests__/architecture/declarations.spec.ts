import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { API_SRC, moduleOf, srcPath, syntaxOf, tsFiles } from './_helpers.ts';

/** The modules whose files are classes: controllers, MCP tools, services, repositories, integrations. Models may too. */
const CLASS_MODULES: readonly string[] = ['models', 'controllers', 'mcp', 'services', 'repositories', 'integrations'];

/**
 * Finds the declarations a file makes outside their place (docs/architecture.md): interfaces, types and enums describe
 * data, so they live in models/ and nowhere else, never at the top of the file that uses them; classes live in models/
 * and in the modules whose files are classes.
 *
 * @param file - the file, relative to src/.
 * @param source - its syntax tree.
 * @returns one line per declaration out of place, saying where it goes.
 */
function misplacedDeclarationsOf(file: string, source: ts.SourceFile): string[] {
  const module = moduleOf(file);
  const problems: string[] = [];
  const visit = (node: ts.Node): void => {
    if (module !== 'models' && ts.isInterfaceDeclaration(node)) {
      problems.push(`src/${file} declares the interface ${node.name.text}: move it to a file of its own in models/.`);
    } else if (module !== 'models' && ts.isTypeAliasDeclaration(node)) {
      problems.push(`src/${file} declares the type ${node.name.text}: move it to a file of its own in models/.`);
    } else if (module !== 'models' && ts.isEnumDeclaration(node)) {
      problems.push(`src/${file} declares the enum ${node.name.text}: move it to a file of its own in models/.`);
    } else if ((ts.isClassDeclaration(node) || ts.isClassExpression(node)) && !CLASS_MODULES.includes(module)) {
      problems.push(
        `src/${file} declares the class ${node.name?.text ?? '(unnamed)'}: classes live in ` +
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
      ['models/recipe.model.ts', 'export interface Recipe { id: string }\nexport type Heat = 1 | 2 | 3;'],
      ['models/unit.model.ts', 'export enum Unit { Gram = "g" }'],
      ['models/http-error.model.ts', 'export class NotFoundError extends Error {}'],
      ['controllers/recipe.controller.ts', 'export class RecipeController { list(): string[] { return []; } }'],
      ['mcp/save-recipe.tool.ts', 'export class SaveRecipeTool {}'],
      ['services/recipe.service.ts', 'export class RecipeService {}'],
      ['integrations/push.integration.ts', 'export class PushIntegration {}'],
      ['helpers/days.helper.ts', 'export function today(now: Date): string { return now.toISOString(); }'],
    ])('Then %s passes', (file, text) => {
      expect.assertions(1);

      expect(misplacedDeclarationsOf(file, parse(text))).toEqual([]);
    });
  });

  describe('When the rules check files written to break them', () => {
    it.each([
      ['an interface in a service', 'services/recipe.service.ts', 'interface Row { id: string }', 'interface Row'],
      ['a type in a helper', 'helpers/days.helper.ts', 'export type Day = string;', 'type Day'],
      ['a type inside a function', 'mappers/a.mapper.ts', 'function f(): void { type Local = string; }', 'type Local'],
      ['an enum in the config', 'configs/a.config.ts', 'enum Level { Low }', 'enum Level'],
      ['a class in a helper', 'helpers/clock.helper.ts', 'export class Clock {}', 'class Clock'],
      ['a class in a file at the root', 'deps.ts', 'const Holder = class {};', 'class (unnamed)'],
    ])('Then %s is reported', (_case, file, text, expected) => {
      expect.assertions(2);

      const problems = misplacedDeclarationsOf(file, parse(text));

      expect(problems).toHaveLength(1);
      expect(problems[0]).toContain(expected);
    });
  });

  describe('When the rules check the api', () => {
    it('Then every interface, type, enum and class is in its place', () => {
      expect.assertions(2);

      const files = tsFiles(API_SRC);
      const problems = files.flatMap(file => misplacedDeclarationsOf(srcPath(file), syntaxOf(file)));

      expect(files.length, 'the walk found no files in src/').toBeGreaterThan(0);
      expect(problems.join('\n')).toBe('');
    });
  });
});
