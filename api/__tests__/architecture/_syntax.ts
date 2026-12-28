import ts from 'typescript';

// What the architecture specs read in a syntax tree. Not a *.spec.ts file, so Vitest does not run it.

/**
 * Parses a file written for a case.
 *
 * @param text - the file's code.
 * @returns its syntax tree.
 */
export function parse(text: string): ts.SourceFile {
  return ts.createSourceFile('case.ts', text, ts.ScriptTarget.Latest, true);
}

/**
 * @param statement - a statement at the top of a file.
 * @returns whether it is exported.
 */
export function isExported(statement: ts.Statement): boolean {
  if (!ts.canHaveModifiers(statement)) return false;
  return (ts.getModifiers(statement) ?? []).some(modifier => modifier.kind === ts.SyntaxKind.ExportKeyword);
}

/**
 * @param expression - an expression, such as a variable's first value.
 * @returns the same expression without the parentheses, `as`, `satisfies` and `!` around it.
 */
export function unwrap(expression: ts.Expression): ts.Expression {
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
 * @param expression - a value; nothing for a variable without one.
 * @returns whether it is a function: an arrow function or a function expression.
 */
export function isFunctionValue(expression: ts.Expression | undefined): boolean {
  if (expression === undefined) return false;
  const value = unwrap(expression);
  return ts.isArrowFunction(value) || ts.isFunctionExpression(value);
}

/**
 * Finds the value a name stands for, looking from the innermost block outwards, as the language does.
 *
 * @param name - an identifier, where it is read.
 * @returns the value of the `const` it names; nothing for a parameter, an import or a variable that changes.
 */
function constantValueOf(name: ts.Identifier): ts.Expression | undefined {
  for (let scope: ts.Node | undefined = name.parent; scope !== undefined; scope = scope.parent) {
    if (ts.isFunctionLike(scope) && scope.parameters.some(parameter => parameter.name.getText() === name.text)) break;
    if (!ts.isBlock(scope) && !ts.isSourceFile(scope)) continue;
    const declared = scope.statements
      .filter(ts.isVariableStatement)
      .flatMap(statement => [...statement.declarationList.declarations])
      .find(declaration => declaration.name.getText() === name.text);
    if (declared) return (declared.parent.flags & ts.NodeFlags.Const) === 0 ? undefined : declared.initializer;
  }
  return undefined;
}

/**
 * Whether a value is fixed when the file is written: a literal, or a list, an object, a sum or a template made of fixed
 * values alone. An empty list or object is not: it is where something starts from.
 *
 * @param expression - a value.
 * @returns whether it is fixed.
 */
export function isFixedValue(expression: ts.Expression): boolean {
  const value = unwrap(expression);
  if (ts.isLiteralExpression(value)) return true;
  if ([ts.SyntaxKind.TrueKeyword, ts.SyntaxKind.FalseKeyword, ts.SyntaxKind.NullKeyword].includes(value.kind)) {
    return true;
  }
  if (ts.isIdentifier(value)) {
    const named = constantValueOf(value);
    return named !== undefined && isFixedValue(named);
  }
  if (ts.isPrefixUnaryExpression(value)) return isFixedValue(value.operand);
  if (ts.isBinaryExpression(value)) return isFixedValue(value.left) && isFixedValue(value.right);
  if (ts.isTemplateExpression(value)) return value.templateSpans.every(span => isFixedValue(span.expression));
  if (ts.isArrayLiteralExpression(value)) return value.elements.length > 0 && value.elements.every(isFixedValue);
  if (!ts.isObjectLiteralExpression(value) || value.properties.length === 0) return false;
  return value.properties.every(
    property =>
      (ts.isPropertyAssignment(property) && isFixedValue(property.initializer)) ||
      (ts.isShorthandPropertyAssignment(property) && isFixedValue(property.name)),
  );
}
