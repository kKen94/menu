import { readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { API_DIR, DTO_SRC, importsOf, syntaxOf, tsFiles } from './_helpers.ts';

/**
 * Checks what a dto file imports: dto is shared by the api and the client, so it imports its own files, the validators
 * of class-validator and `@Type()` of class-transformer, which says the class of a list's items, and nothing that ties
 * it to the server or to a browser.
 *
 * @param specifiers - what the file imports.
 * @returns the imports that are not allowed.
 */
function dtoImportProblems(specifiers: readonly string[]): string[] {
  return specifiers.filter(specifier => !/^(\.\/|class-(validator|transformer)$)/.test(specifier));
}

/**
 * The HTTP errors routing-controllers exports under the same names as the api's own (models/http-error.model.ts): an
 * import of one compiles and works, so only this rule notices that the api would then have two sets of errors.
 *
 * @param source - a file's syntax tree.
 * @returns the error classes it imports from routing-controllers.
 */
function frameworkErrorImports(source: ts.SourceFile): string[] {
  return source.statements.flatMap(statement => {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) return [];
    if (statement.moduleSpecifier.text !== 'routing-controllers') return [];
    const bindings = statement.importClause?.namedBindings;
    if (!bindings || !ts.isNamedImports(bindings)) return [];
    return bindings.elements.map(element => (element.propertyName ?? element.name).text).filter(n => /Error$/.test(n));
  });
}

/** Every TypeScript file of the api package: src/, the tests and the config files at its root. */
function apiFiles(): string[] {
  const atRoot = readdirSync(API_DIR)
    .filter(entry => entry.endsWith('.ts'))
    .map(entry => join(API_DIR, entry));
  return [...tsFiles(join(API_DIR, 'src')), ...tsFiles(join(API_DIR, '__tests__')), ...atRoot];
}

describe('Given the boundaries between the packages', () => {
  describe('When the dto rule checks imports written to pass and to fail it', () => {
    it('Then its own files, class-validator and class-transformer pass, anything else fails', () => {
      expect.assertions(2);

      expect(dtoImportProblems(['./health.dto.ts', 'class-validator', 'class-transformer'])).toEqual([]);
      expect(dtoImportProblems(['koa', '../../api/src/models/index.ts', 'class-validator-extra'])).toHaveLength(3);
    });
  });

  describe('When the rules check the code', () => {
    it('Then dto imports only its own files, class-validator and class-transformer', () => {
      expect.assertions(2);

      const files = tsFiles(DTO_SRC);

      expect(files.length, 'the walk found no dto files').toBeGreaterThan(0);
      expect(
        files.flatMap(file =>
          dtoImportProblems(importsOf(syntaxOf(file))).map(s => `${relative(DTO_SRC, file)}: ${s}`),
        ),
        'keep dto free of the server and of the browser: move the code to the api or to the client',
      ).toEqual([]);
    });

    it('Then no file of the api imports another package by a relative path', () => {
      expect.assertions(2);

      const files = apiFiles();
      const escapes = files.flatMap(file =>
        importsOf(syntaxOf(file))
          .filter(specifier => specifier.startsWith('.'))
          .filter(specifier => relative(API_DIR, resolve(dirname(file), specifier)).startsWith('..'))
          .map(specifier => `${relative(API_DIR, file)}: ${specifier}`),
      );

      expect(files.length, 'the walk found no api files').toBeGreaterThan(0);
      expect(escapes, 'import another package by its name, such as dto').toEqual([]);
    });

    it('Then the api has one set of HTTP errors: none is imported from routing-controllers', () => {
      expect.assertions(2);

      const fixture = ts.createSourceFile(
        'fixture.ts',
        "import { Get, NotFoundError as Missing } from 'routing-controllers';",
        ts.ScriptTarget.Latest,
        true,
      );
      const imported = apiFiles().flatMap(file => frameworkErrorImports(syntaxOf(file)));

      expect(frameworkErrorImports(fixture), 'the rule must see an aliased import').toEqual(['NotFoundError']);
      expect(imported, 'import the error from @models instead').toEqual([]);
    });
  });
});
