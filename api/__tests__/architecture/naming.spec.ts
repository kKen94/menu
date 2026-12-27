import { existsSync, readdirSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { API_SRC, requireDir, srcPath, syntaxOf, tsFiles } from './_helpers.ts';

/** The suffix of the files in each folder of src/, so a file's name says what kind of file it is. */
const SUFFIXES: Record<string, RegExp> = {
  configs: /\.config\.ts$/,
  controllers: /\.controller\.ts$/,
  db: /\.db\.ts$/,
  helpers: /\.helper\.ts$/,
  integrations: /\.integration\.ts$/,
  mappers: /\.mapper\.ts$/,
  mcp: /\.tool\.ts$/,
  middlewares: /\.middleware\.ts$/,
  models: /\.model\.ts$/,
  repositories: /\.repository\.ts$/,
  schemas: /\.schema\.ts$/,
  services: /\.service\.ts$/,
};

/** The folders under src/. */
const FOLDERS = readdirSync(API_SRC).filter(entry => statSync(join(API_SRC, entry)).isDirectory());

/**
 * Checks that a barrel only wires its module: it may import, re-export and build a list of what it exports, as
 * `CONTROLLERS` does, but declares no class, function or enum, and holds no logic.
 *
 * @param source - the barrel's syntax tree.
 * @returns one line per statement that is not wiring; empty when the barrel is fine.
 */
function barrelProblems(source: ts.SourceFile): string[] {
  const isWiring = (statement: ts.Statement): boolean => {
    if (ts.isImportDeclaration(statement) || ts.isExportDeclaration(statement)) return true;
    if (!ts.isVariableStatement(statement)) return false;
    return statement.declarationList.declarations.every(
      ({ initializer }) =>
        initializer !== undefined &&
        (ts.isArrayLiteralExpression(initializer) || ts.isObjectLiteralExpression(initializer)) &&
        !/=>|\bfunction\b/.test(initializer.getText()),
    );
  };
  return source.statements
    .filter(statement => !isWiring(statement))
    .map(statement => `${basename(source.fileName)}: '${statement.getText().split('\n')[0]}' is not wiring`);
}

describe('Given the naming rules of src/', () => {
  it('Then every folder has a naming rule', () => {
    expect.assertions(1);

    const unnamed = FOLDERS.filter(folder => !(folder in SUFFIXES));

    expect(unnamed, 'add the folder’s suffix to SUFFIXES in this spec and to docs/architecture.md').toEqual([]);
  });

  it.each(Object.entries(SUFFIXES))('Then every file in %s/ has its suffix', (folder, suffix) => {
    expect.assertions(2);

    const files = tsFiles(requireDir(join(API_SRC, folder))).filter(file => basename(file) !== 'index.ts');

    expect(files.length, `${folder}/ has no files: the walk is broken`).toBeGreaterThan(0);
    expect(
      files.map(file => srcPath(file)).filter(path => !suffix.test(path)),
      `rename each file to end in ${suffix.source.replace(/\\/g, '')}`,
    ).toEqual([]);
  });

  it('Then every folder has a barrel, the index.ts its alias points at', () => {
    expect.assertions(1);

    expect(FOLDERS.filter(folder => !existsSync(join(API_SRC, folder, 'index.ts')))).toEqual([]);
  });
});

describe('Given the rule that a barrel only wires its module', () => {
  const parse = (text: string): ts.SourceFile => ts.createSourceFile('index.ts', text, ts.ScriptTarget.Latest, true);

  it('Then a barrel that re-exports and lists its classes passes', () => {
    expect.assertions(1);

    const barrel = parse(
      "import { A } from './a.controller.ts';\nexport { A };\nexport type { B } from './b.model.ts';\nexport const ALL = [A];",
    );

    expect(barrelProblems(barrel)).toEqual([]);
  });

  it.each([
    ['a function', 'export function helper(): void {}'],
    ['a class', 'export class Thing {}'],
    ['an enum', 'export enum Kind { A }'],
    ['an arrow function in a list', 'export const HANDLERS = [() => 1];'],
    ['a call', "console.log('hi');"],
  ])('Then a barrel with %s fails', (_case, text) => {
    expect.assertions(1);

    expect(barrelProblems(parse(text))).toHaveLength(1);
  });

  it('Then every barrel in src/ only wires its module', () => {
    expect.assertions(2);

    const barrels = tsFiles(API_SRC).filter(file => basename(file) === 'index.ts');

    expect(barrels.length, 'the walk found no barrels').toBeGreaterThan(0);
    expect(
      barrels.flatMap(file => barrelProblems(syntaxOf(file))),
      'move the logic into a file of the module',
    ).toEqual([]);
  });
});
