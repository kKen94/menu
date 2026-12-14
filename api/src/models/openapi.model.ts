import type { getOperation, routingControllersToSpec } from 'routing-controllers-openapi';
import type { CONSTANTS } from '@constants';

/** The api's contract: an OpenAPI document, typed as routing-controllers-openapi builds it. */
export type OpenApiDocument = ReturnType<typeof routingControllersToSpec>;

/** One operation of the document, typed as routing-controllers-openapi builds it. */
export type OpenApiOperation = ReturnType<typeof getOperation>;

/** A path of the document, as far as the contract reads it: its operations, under their methods. */
export type OpenApiPathItem = Partial<Record<(typeof CONSTANTS.OPENAPI_METHODS)[number], OpenApiOperation>>;
