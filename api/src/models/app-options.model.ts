import type { ClientFiles } from './client-file.model.ts';
import type { McpConfig } from './mcp-config.model.ts';

/** What the app serves besides the api's routes. */
export interface AppOptions {
  /** The client's build: without it the app serves only the api, as on a developer's machine. */
  clientFiles?: ClientFiles;
  /** The MCP server on `/mcp`: without it the path answers 404, as on a developer's machine with no token. */
  mcp?: McpConfig;
  /** The release that runs, which every answer of the api carries: without it none does, as in most specs. */
  release?: string;
}
