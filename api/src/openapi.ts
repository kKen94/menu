import { createRequire } from 'node:module';
import type * as classTransformerStorage from 'class-transformer/types/storage.js';
import { validationMetadatasToSchemas } from 'class-validator-jsonschema';
import { HttpErrorDto } from 'dto';
import { getMetadataArgsStorage } from 'routing-controllers';
import { routingControllersToSpec } from 'routing-controllers-openapi';
import { CONSTANTS } from '@constants';
import { operationsOf } from '@helpers';
import type { OpenApiDocument } from '@models';
import { ROUTING_OPTIONS } from '@routing';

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
  // What `@Type()` says of a list of classes, such as the steps of a recipe: without it the contract would not know the
  // class of the items. class-transformer keeps it in a file of its own that its index does not export, and declares
  // the file's types in another folder.
  const { defaultMetadataStorage } = createRequire(import.meta.url)(
    'class-transformer/cjs/storage.js',
  ) as typeof classTransformerStorage;
  const storage = getMetadataArgsStorage();
  const document = routingControllersToSpec(storage, ROUTING_OPTIONS, {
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
    tags: [...CONSTANTS.OPENAPI_TAGS],
    components: {
      schemas: validationMetadatasToSchemas({
        classTransformerMetadataStorage: defaultMetadataStorage,
        refPointerPrefix: CONSTANTS.OPENAPI_SCHEMAS,
      }),
    },
  });
  for (const { operation } of operationsOf(document)) {
    operation.responses['500'] ??= {
      description:
        'Something failed on the api’s side. The message is a generic one: the real error is only in the log.',
      content: { 'application/json': { schema: { $ref: `${CONSTANTS.OPENAPI_SCHEMAS}${HttpErrorDto.name}` } } },
    };
  }
  // The class of a query string is written out in its route's parameters, field by field, so nothing points at its
  // schema any more: Spectral reports such a schema, which is how it finds a dto nobody uses.
  for (const { object, method, index } of storage.params.filter(({ type }) => type === 'queries')) {
    const paramTypes = Reflect.getMetadata('design:paramtypes', object as object, method) as unknown[];
    const { name } = paramTypes[index] as { name: string };
    delete document.components?.schemas?.[name];
  }
  // In the order the specification lists them, which is the order a reader expects: the approved copy is read in diffs.
  const { openapi, info, servers, tags, paths, components, ...rest } = document;
  return { openapi, info, servers, tags, paths, components, ...rest };
}
