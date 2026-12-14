import { validationMetadatasToSchemas } from 'class-validator-jsonschema';
import { HttpErrorDto } from 'dto';
import { getMetadataArgsStorage } from 'routing-controllers';
import { type getOperation, routingControllersToSpec } from 'routing-controllers-openapi';
import { ROUTING_OPTIONS } from '@app';

/** The api's contract: an OpenAPI document, typed as routing-controllers-openapi builds it. */
export type OpenApiDocument = ReturnType<typeof routingControllersToSpec>;

/** One operation of the document, typed as routing-controllers-openapi builds it. */
type Operation = ReturnType<typeof getOperation>;

/** The methods a path holds its operations under, as the OpenAPI specification lists them. */
const METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'] as const;

/** A path of the document, as far as this file reads it: its operations, under their methods. */
type PathItem = Partial<Record<(typeof METHODS)[number], Operation>>;

/** Where a `$ref` finds the schema of a dto class: under the class's name. */
const SCHEMAS = '#/components/schemas/';

/**
 * The tags that group the operations, one per controller, with what its routes are about. routing-controllers-openapi
 * tags each operation with its controller's name, without `Controller`: Spectral fails on an operation whose tag is not
 * here, and the contract test on a tag here that no operation uses.
 */
const TAGS = [{ name: 'Health', description: 'The api’s own state: whether it and its database are up.' }];

/**
 * Builds the api's contract (ADR 0003): the OpenAPI document of every route, generated from the controllers'
 * decorators and from the dto classes, never written by hand. The contract test compares it with the approved copy,
 * api/openapi.json, which the client's SDK is generated from, and checks it with Spectral.
 *
 * On top of what the decorators say, every operation gets the 500 that any route can answer.
 *
 * @returns the document.
 */
export function createOpenApiDocument(): OpenApiDocument {
  const document = routingControllersToSpec(getMetadataArgsStorage(), ROUTING_OPTIONS, {
    // The latest version of the specification (September 2025): Spectral checks it against its own 3.2 schema, and
    // orval 8.53 generates the client from it (both tried on 14 December 2026).
    openapi: '3.2.0',
    info: {
      title: 'menu',
      // The version of the contract, not of a release: the client and the api ship together, in one image (ADR 0010),
      // so it changes only when a client still open or installed in a browser could no longer talk to the api.
      version: '1.0.0',
      description:
        'The HTTP api of menu, the recipe book and weekly meal planner: the routes the app calls, all under `/api`. ' +
        'Every error, whatever the route, answers with the same body, `HttpErrorDto`.',
    },
    // What OpenAPI assumes when servers are missing: the api is on the origin the app is served from.
    servers: [{ url: '/', description: 'The origin the app is served from.' }],
    tags: TAGS,
    components: { schemas: validationMetadatasToSchemas({ refPointerPrefix: SCHEMAS }) },
  });
  for (const { operation } of operationsOf(document)) {
    operation.responses['500'] ??= {
      description:
        'Something failed on the api’s side. The message is a generic one: the real error is only in the log.',
      content: { 'application/json': { schema: { $ref: `${SCHEMAS}${HttpErrorDto.name}` } } },
    };
  }
  // In the order the specification lists them, which is the order a reader expects: the approved copy is read in diffs.
  const { openapi, info, servers, tags, paths, components, ...rest } = document;
  return { openapi, info, servers, tags, paths, components, ...rest };
}

/**
 * Lists the operations of a document.
 *
 * @param document - the contract.
 * @returns each operation, named by its method and path, such as `GET /api/health`.
 */
export function operationsOf(document: OpenApiDocument): { name: string; operation: Operation }[] {
  // openapi3-ts types a path as `any`: what this file reads of it is spelled out in PathItem.
  return Object.entries(document.paths as Record<string, PathItem>).flatMap(([path, item]) =>
    METHODS.flatMap(method => {
      const operation = item[method];
      return operation ? [{ name: `${method.toUpperCase()} ${path}`, operation }] : [];
    }),
  );
}
