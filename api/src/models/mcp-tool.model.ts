import type { z } from 'zod';

/**
 * One tool of the MCP server (ADR 0006): what Claude reads in `tools/list`, and what runs on `tools/call`. Each tool is
 * a class in mcp/ with the one instance the server registers. The MCP middleware registers every tool on each
 * request's server, and helpers/mcp-tool.helper.ts turns what a tool throws into a tool error.
 */
export interface McpTool<Input extends z.ZodObject = z.ZodObject, Output extends z.ZodObject = z.ZodObject> {
  /** The name Claude calls it by: lower-case words joined by `_`, 64 characters at most. */
  readonly name: string;
  /** The name people read in the list of the connector's tools. */
  readonly title: string;
  /** What it does, what it returns and what it does not do: Claude chooses a tool by it. */
  readonly description: string;
  /** Its arguments, strict, so the SDK refuses an unknown one before the tool runs. */
  readonly inputSchema: Input;
  /** What it returns: the SDK checks every result against it. */
  readonly outputSchema: Output;
  /** What it does to the world. All four hints are set: the protocol assumes the worst of a missing one. */
  readonly annotations: {
    readonly readOnlyHint: boolean;
    readonly destructiveHint: boolean;
    readonly idempotentHint: boolean;
    readonly openWorldHint: boolean;
  };

  /**
   * Runs the tool.
   *
   * @param input - the arguments, already checked against `inputSchema`.
   * @returns the result, which must match `outputSchema`.
   * @throws HttpError for a failure written for the caller; anything else is logged and answered as a server error.
   */
  run(input: z.output<Input>): Promise<z.output<Output>>;
}
