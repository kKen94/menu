import { CONSTANTS } from '@constants';
import type { OpenApiDocument, OpenApiOperation, OpenApiPathItem } from '@models';

/**
 * Lists the operations of a document: the contract adds the 500 to each of them, and the contract test reads them.
 *
 * @param document - the contract.
 * @returns each operation, named by its method and path, such as `GET /api/health`.
 */
export function operationsOf(document: OpenApiDocument): { name: string; operation: OpenApiOperation }[] {
  // openapi3-ts types a path as `any`: what this file reads of it is spelled out in OpenApiPathItem.
  return Object.entries(document.paths as Record<string, OpenApiPathItem>).flatMap(([path, item]) =>
    CONSTANTS.OPENAPI_METHODS.flatMap(method => {
      const operation = item[method];
      return operation ? [{ name: `${method.toUpperCase()} ${path}`, operation }] : [];
    }),
  );
}
