/**
 * What a tool call answers, in the shape of the protocol's `CallToolResult`: the result as structured content, checked
 * against the tool's output schema, plus the same result as JSON text for the clients that read only text; or a tool
 * error, whose text says what went wrong and whether calling again can help.
 */
export type McpToolResult =
  | { content: [{ type: 'text'; text: string }]; structuredContent: Record<string, unknown> }
  | { isError: true; content: [{ type: 'text'; text: string }] };
