import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, posix, relative, resolve, sep } from 'node:path';
import ts from 'typescript';

// The pieces the architecture specs share. Not a *.spec.ts file, so Vitest does not run it.

export const API_DIR = resolve(import.meta.dirname, '../..');
export const API_SRC = join(API_DIR, 'src');
export const DTO_SRC = resolve(API_DIR, '../dto/src');

/**
 * Checks that a folder a rule walks still exists. A rule over a renamed or deleted folder would walk no files and pass,
 * covering nothing; this makes it fail instead.
 *
 * @param dir - the folder the rule walks.
 * @returns the same folder.
 * @throws Error naming the folder and the fix.
 */
export function requireDir(dir: string): string {
  if (!existsSync(dir)) {
    throw new Error(
      `An architecture rule walks '${relative(API_DIR, dir)}', which no longer exists: every rule on it would pass over ` +
        'zero files. Point the rule at the folder’s new name, or delete the rule if the folder is gone for good.',
    );
  }
  return dir;
}

/**
 * Lists the TypeScript files under a folder, subfolders included.
 *
 * @param dir - the folder to walk; it must exist.
 * @returns the absolute paths of its `.ts` files.
 */
export function tsFiles(dir: string): string[] {
  return readdirSync(requireDir(dir)).flatMap(entry => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) return tsFiles(full);
    return entry.endsWith('.ts') ? [full] : [];
  });
}

/**
 * Reads a file's syntax tree.
 *
 * @param file - the file's absolute path.
 * @returns the tree TypeScript builds for it.
 */
export function syntaxOf(file: string): ts.SourceFile {
  return ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
}

/**
 * Lists every module a file imports, read from its syntax tree, so comments and strings that look like imports do not
 * count: `import` and `export ... from` (type-only ones too), `import x = require()`, `import()` and `require()` calls,
 * and `typeof import()` types.
 *
 * @param source - the file's syntax tree.
 * @returns the module specifiers, in order of appearance.
 */
export function importsOf(source: ts.SourceFile): string[] {
  const specifiers: string[] = [];
  const visit = (node: ts.Node): void => {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier) {
      if (ts.isStringLiteral(node.moduleSpecifier)) specifiers.push(node.moduleSpecifier.text);
    } else if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference)) {
      const { expression } = node.moduleReference;
      if (ts.isStringLiteral(expression)) specifiers.push(expression.text);
    } else if (ts.isCallExpression(node)) {
      const [first] = node.arguments;
      const isImport = node.expression.kind === ts.SyntaxKind.ImportKeyword;
      const isRequire = ts.isIdentifier(node.expression) && node.expression.text === 'require';
      if ((isImport || isRequire) && first && ts.isStringLiteral(first)) specifiers.push(first.text);
    } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
      const { literal } = node.argument;
      if (ts.isStringLiteral(literal)) specifiers.push(literal.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return specifiers;
}

/**
 * Lists the modules a file imports for their types alone: with `import type` or `export type … from`, which the build
 * erases, so they load nothing at run time. `import { type X }` is not one of them: with `verbatimModuleSyntax` it stays
 * in the build as an import of the module.
 *
 * @param source - the file's syntax tree.
 * @returns the module specifiers that the file names only in type-only imports and exports.
 */
export function typeOnlyImportsOf(source: ts.SourceFile): string[] {
  const typeOnly = new Set<string>();
  const loaded = new Set<string>();
  for (const statement of source.statements) {
    if (!ts.isImportDeclaration(statement) && !ts.isExportDeclaration(statement)) continue;
    const { moduleSpecifier } = statement;
    if (!moduleSpecifier || !ts.isStringLiteral(moduleSpecifier)) continue;
    const isTypeOnly = ts.isImportDeclaration(statement)
      ? statement.importClause?.isTypeOnly === true
      : statement.isTypeOnly;
    (isTypeOnly ? typeOnly : loaded).add(moduleSpecifier.text);
  }
  return [...typeOnly].filter(specifier => !loaded.has(specifier));
}

/**
 * The path aliases from api/tsconfig.json, the one list every tool reads.
 *
 * @returns each alias with the file it stands for, relative to src/ (`@configs` → `configs/index.ts`).
 */
export function aliases(): Record<string, string> {
  const tsconfigPath = join(API_DIR, 'tsconfig.json');
  const read = ts.readConfigFile(tsconfigPath, path => ts.sys.readFile(path));
  if (read.error) throw new Error(ts.flattenDiagnosticMessageText(read.error.messageText, '\n'));
  const { compilerOptions } = read.config as { compilerOptions: { paths: Record<string, [string]> } };
  return Object.fromEntries(
    Object.entries(compilerOptions.paths).map(([alias, [target]]) => [alias, srcPath(resolve(API_DIR, target))]),
  );
}

/**
 * @param file - an absolute path under src/.
 * @returns the path relative to src/, with forward slashes (`helpers/logger.helper.ts`).
 */
export function srcPath(file: string): string {
  return relative(API_SRC, file).split(sep).join(posix.sep);
}

/**
 * The module a file belongs to: the first folder under src/, or the file's name for a file at the root of src/.
 *
 * @param path - a path relative to src/, with forward slashes.
 * @returns the module's name (`helpers`, `app`), or `..` for a path outside src/.
 */
export function moduleOf(path: string): string {
  const [first = ''] = path.split('/');
  return path.includes('/') ? first : first.replace(/\.ts$/, '');
}
