import { join, resolve } from 'node:path';
import ts from 'typescript';
import { API_DIR } from './paths.ts';

/**
 * Reads the path aliases from api/tsconfig.json, the one list that tsc, tsc-alias, madge, the ESLint resolver, Vitest
 * and the architecture specs read, so no tool keeps a copy of its own.
 *
 * @returns each alias with the absolute path of the file it stands for.
 */
export function aliasFiles(): Record<string, string> {
  const read = ts.readConfigFile(join(API_DIR, 'tsconfig.json'), path => ts.sys.readFile(path));
  if (read.error) throw new Error(ts.flattenDiagnosticMessageText(read.error.messageText, '\n'));
  const { compilerOptions } = read.config as { compilerOptions: { paths: Record<string, [string]> } };
  return Object.fromEntries(
    Object.entries(compilerOptions.paths).map(([alias, [target]]) => [alias, resolve(API_DIR, target)]),
  );
}
