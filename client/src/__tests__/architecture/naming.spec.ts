import { existsSync, readdirSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { APP_SRC, appPath, requireDir, syntaxOf, tsFiles } from './_helpers';

/** The suffix of the files in each folder of src/app/, so a file's name says what kind of file it is. */
const SUFFIXES: Record<string, RegExp> = {
  helpers: /\.helper\.ts$/,
  interceptors: /\.interceptor\.ts$/,
  models: /\.(model|type|enum)\.ts$/,
  services: /\.service\.ts$/,
};

/** The folders whose naming the rules below do not cover: the SDK is orval's, the components have rules of their own. */
const OTHER_FOLDERS = ['api', 'components'];

/** The two kinds of component: the pages (views) and the reused pieces (utils). */
const COMPONENT_KINDS = ['views', 'utils'];

/** The folders under src/app/. */
const FOLDERS = readdirSync(APP_SRC).filter(entry => statSync(join(APP_SRC, entry)).isDirectory());

/**
 * Checks that a barrel only wires its module: it may import and re-export, but declares nothing and holds no logic.
 *
 * @param source - the barrel's syntax tree.
 * @returns one line per statement that is not wiring; empty when the barrel is fine.
 */
function barrelProblems(source: ts.SourceFile): string[] {
  return source.statements
    .filter(statement => !ts.isImportDeclaration(statement) && !ts.isExportDeclaration(statement))
    .map(statement => `${basename(source.fileName)}: '${statement.getText().split('\n')[0]}' is not wiring`);
}

/**
 * Checks a component's folder: one component, `name/name.component.ts` with its template `name.component.html`.
 *
 * @param kind - views or utils.
 * @param folder - the component's folder name.
 * @returns one line per file out of place.
 */
function componentFolderProblems(kind: string, folder: string): string[] {
  const dir = join(APP_SRC, 'components', kind, folder);
  if (!statSync(dir).isDirectory()) return [`components/${kind}/${folder}: a component lives in a folder of its own`];
  const expected = [`${folder}.component.html`, `${folder}.component.ts`];
  const found = readdirSync(dir).sort();
  return found.join() === expected.join()
    ? []
    : [`components/${kind}/${folder}/ holds ${found.join(', ')}: expected ${expected.join(' and ')}`];
}

describe('Given the naming rules of src/app/', () => {
  it('Then every folder has a naming rule', () => {
    expect.assertions(1);

    const unnamed = FOLDERS.filter(folder => !(folder in SUFFIXES) && !OTHER_FOLDERS.includes(folder));

    expect(unnamed, 'add the folder’s suffix to SUFFIXES in this spec and to docs/architecture.md').toEqual([]);
  });

  it.each(Object.entries(SUFFIXES))('Then every file in %s/ has its suffix', (folder, suffix) => {
    expect.assertions(2);

    const files = tsFiles(requireDir(join(APP_SRC, folder))).filter(file => basename(file) !== 'index.ts');

    expect(files.length, `${folder}/ has no files: the walk is broken`).toBeGreaterThan(0);
    expect(
      files.map(file => appPath(file)).filter(path => !suffix.test(path)),
      `rename each file to end in ${suffix.source.replace(/\\/g, '')}`,
    ).toEqual([]);
  });

  it('Then the components are pages (views) or reused pieces (utils), and nothing else', () => {
    expect.assertions(1);

    expect(readdirSync(requireDir(join(APP_SRC, 'components'))).sort()).toEqual([...COMPONENT_KINDS].sort());
  });

  it.each(COMPONENT_KINDS)('Then every component in %s/ has its own folder, with its class and its template', kind => {
    expect.assertions(2);

    const folders = readdirSync(requireDir(join(APP_SRC, 'components', kind))).filter(entry => entry !== 'index.ts');

    expect(folders.length, `components/${kind}/ has no components: the walk is broken`).toBeGreaterThan(0);
    expect(folders.flatMap(folder => componentFolderProblems(kind, folder))).toEqual([]);
  });

  it('Then every module imported through an alias has its barrel, and the pages have none', () => {
    expect.assertions(2);

    const withBarrel = [...Object.keys(SUFFIXES), 'components/utils'];

    expect(withBarrel.filter(folder => !existsSync(join(APP_SRC, folder, 'index.ts')))).toEqual([]);
    expect(
      existsSync(join(APP_SRC, 'components', 'views', 'index.ts')),
      'a page is loaded when it opens, from app.routes.ts: a barrel would invite a static import',
    ).toBe(false);
  });
});

describe('Given the rule that a barrel only wires its module', () => {
  const parse = (text: string): ts.SourceFile => ts.createSourceFile('index.ts', text, ts.ScriptTarget.Latest, true);

  it('Then a barrel that re-exports passes', () => {
    expect.assertions(1);

    const barrel = parse("export { A } from './a.service';\nexport type { B } from './b.model';");

    expect(barrelProblems(barrel)).toEqual([]);
  });

  it.each([
    ['a function', 'export function helper(): void {}'],
    ['a class', 'export class Thing {}'],
    ['a constant', 'export const LIST = [1];'],
    ['a call', "console.log('hi');"],
  ])('Then a barrel with %s fails', (_case, text) => {
    expect.assertions(1);

    expect(barrelProblems(parse(text))).toHaveLength(1);
  });

  it('Then every barrel in src/app/ only wires its module', () => {
    expect.assertions(2);

    const barrels = tsFiles(APP_SRC).filter(file => basename(file) === 'index.ts');

    expect(barrels.length, 'the walk found no barrels').toBeGreaterThan(0);
    expect(
      barrels.flatMap(file => barrelProblems(syntaxOf(file))),
      'move the logic into a file of the module',
    ).toEqual([]);
  });
});
