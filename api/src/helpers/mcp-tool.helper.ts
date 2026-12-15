import { CONSTANTS } from '@constants';
import type { McpTool, McpToolResult } from '@models';
import { causesOf } from './error-causes.helper.ts';
import { logger } from './logger.helper.ts';
import { toHttpError } from './to-http-error.helper.ts';

/**
 * Runs one tool call and shapes its answer (ADR 0006). The result goes back twice, as structured content and as its
 * JSON in a text block, as the protocol asks of a tool with an output schema.
 *
 * A failure becomes a tool error and is never thrown on: the SDK would send a thrown error's message to the caller as
 * it is, and an unexpected error's message can name a host, a file or a query. The caller reads only the message of
 * an HttpError, which is written for it, plus whether calling again can help; the log gets the rest, as the error
 * middleware does for a route.
 *
 * @param tool - the tool to run.
 * @param input - its arguments, already checked against its input schema.
 * @returns the answer for the caller.
 */
export async function runMcpTool(tool: McpTool, input: Record<string, unknown>): Promise<McpToolResult> {
  const startedAt = performance.now();
  try {
    const output = await tool.run(input);
    logger.http(`MCP ${tool.name} answered`, { durationMs: Math.round(performance.now() - startedAt) });
    return { content: [{ type: 'text', text: JSON.stringify(output) }], structuredContent: output };
  } catch (error: unknown) {
    const httpError = toHttpError(error);
    const meta = { status: httpError.statusCode, durationMs: Math.round(performance.now() - startedAt) };
    const serverSide = httpError.statusCode >= 500;
    if (serverSide) {
      logger.error(`MCP ${tool.name} failed`, {
        ...meta,
        stack: error instanceof Error ? error.stack : String(error),
        ...causesOf(error),
      });
    } else {
      logger.warn(`MCP ${tool.name} refused: ${httpError.message}`, meta);
    }
    const hint = serverSide ? CONSTANTS.MCP.ERROR_HINTS.SERVER : CONSTANTS.MCP.ERROR_HINTS.REQUEST;
    return { isError: true, content: [{ type: 'text', text: `${httpError.message}. ${hint}` }] };
  }
}
