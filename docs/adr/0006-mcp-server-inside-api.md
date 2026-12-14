# 0006. The MCP server inside the api

- **Status:** accepted, 2026-12-13
- **Criteria:** M1, M2, M3, M4

## Context

From chat, Claude reads and writes recipes, the weekly plan and outcomes (M1–M4). The data rules are the same as the
app's.

## Options

1. **A second entry point in the api, next to the controllers, that calls the same services.** Only one process touches
   the database.
2. **A separate MCP server that calls the HTTP API.** One more service, which also has to get past the app's login.
3. **A separate MCP server that reads the database.** The data rules are duplicated in two places.

## Decision

Option 1:

- the official SDK `@modelcontextprotocol/server` 2.5, that is v2, which implements the 2026-07-28 specification;
- the Streamable HTTP transport, without sessions, on its own path: `/mcp`;
- the tool schemas in Zod 4;
- the guidelines in [section 5](../idea-criteria-constraints.md#5-guidelines-for-the-mcp-server) of the document count
  as requirements.

## Consequences

- The data rules live in the services, so HTTP and MCP reject the same invalid data with the same message (M3,
  [0003](0003-contract-first.md)).
- An architecture spec forbids the MCP tools from importing the database or Drizzle.
- There are fewer than 15 tools, one per action, with `readOnlyHint` and `destructiveHint`.
- Recipe text goes back to Claude as data, never as an instruction, and no tool returns secrets.
- How to get in with the token is in [0007](0007-authelia-and-mcp-token.md).
