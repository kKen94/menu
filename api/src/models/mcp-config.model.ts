/** What the MCP server needs from the environment (ADR 0007). */
export interface McpConfig {
  /** The token every call must carry in `Authorization: Bearer <token>`. A secret: never logged, never sent back. */
  token: string;
  /** The running build's version, which the server gives Claude beside its name. */
  version: string;
}
