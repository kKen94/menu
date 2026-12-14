# 0003. The contract before the code

- **Status:** accepted, 2026-12-13, as part of [0001](0001-development-method.md)
- **Criteria:** M3, M4

## Context

The client calls the api. If the two sides are written by hand, each on its own, a renamed field breaks only when
someone opens the page.

## Options

1. **The OpenAPI spec generated from the api, and the client SDK generated from the spec.** There is a single source:
   the controller decorators and the `dto` classes.
2. **The spec written by hand, and the code generated on both sides.** One more file to keep in sync with the code.
3. **Only the shared `dto` types, with the HTTP calls written by hand.** No spec to publish, but no check on routes and
   parameters.

## Decision

Option 1:

- routing-controllers, with routing-controllers-openapi and class-validator-jsonschema, produces the OpenAPI 3 spec, and
  Spectral checks it with zero warnings;
- orval generates the Angular SDK from it, ignored by git and regenerated before the type-check, locally and in CI;
- the components read a `*Service` facade that wraps the SDK, never the SDK directly;
- on the wire, errors have a single format: `{ code, name, message, errors? }`.

## Consequences

- A renamed endpoint breaks the client's type-check, not the page.
- An architecture spec forbids hand-written HTTP calls in the client, and its message names the generated method to use.
- The spec served in production is the one from the released commit.
- The MCP server does not go through HTTP: it calls the same services, with its own Zod schemas
  ([0006](0006-mcp-server-inside-api.md)). So that the two entry points do not diverge, the data rules (for example the
  burner level from 1 to 9) live in the services, and a test sends the same invalid data to both entry points and
  expects the same message.
