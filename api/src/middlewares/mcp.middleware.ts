import { format } from 'node:util';
import { toNodeHandler } from '@modelcontextprotocol/node';
import { McpServer, createMcpHandler } from '@modelcontextprotocol/server';
import type { Context, Middleware, Next } from 'koa';
import { CONSTANTS } from '@constants';
import { carriesBearerToken, logger, runMcpTool } from '@helpers';
import { ForbiddenError, type McpConfig, type McpTool, UnauthorizedError } from '@models';

/**
 * Serves the MCP server on `/mcp` with the official SDK (ADR 0006): Streamable HTTP without sessions, for the
 * 2026-07-28 protocol and for the clients that still open with the 2025 `initialize`, as Claude's docs ask. Each
 * request gets a server of its own with every tool on it, so nothing outlives a request.
 *
 * Before the SDK sees a request, two checks refuse it with the api's error body (ADR 0007):
 * - 403 when it carries an `Origin`. Only a browser sends one, and no page of the app calls the MCP server, so such a
 *   request comes from another site, such as one that pointed its name at this server's address;
 * - 401 when it does not carry the token in `Authorization: Bearer <token>`.
 *
 * Then the `Authorization` header is removed, so the SDK and its diagnostics never see the token, and the SDK writes
 * the response itself: Koa is told not to answer, and nothing may throw after that. The middleware is mounted before
 * routing-controllers, so the SDK reads the body itself, up to `CONSTANTS.MCP.MAX_BODY_BYTES`, and answers a malformed
 * one with a JSON-RPC error. Every answer leaves with `CONSTANTS.MCP.CACHE_CONTROL`, the SDK's own included.
 *
 * @param config - the token and the running version.
 * @param tools - the tools to serve.
 * @returns the middleware.
 */
export function mcpMiddleware(config: McpConfig, tools: readonly McpTool[]): Middleware {
  // The SDK writes its warnings to `console` unless it gets a logger: they go to the api's log instead. It has no
  // other level worth keeping, and a level the logger leaves out is dropped.
  const sdkLogger = { warn: (...args: unknown[]): void => void logger.warn(`MCP SDK: ${format(...args)}`) };
  const handler = createMcpHandler(
    () => {
      const server = new McpServer(
        { name: CONSTANTS.MCP.SERVER_NAME, version: config.version },
        // A server lives for one request and the tools change only with a release, so no list ever changes under a
        // caller: saying otherwise would invite a stream that waits for a change that never comes.
        { capabilities: { tools: { listChanged: false } }, logger: sdkLogger },
      );
      for (const tool of tools) {
        server.registerTool(
          tool.name,
          {
            title: tool.title,
            description: tool.description,
            inputSchema: tool.inputSchema,
            outputSchema: tool.outputSchema,
            annotations: { title: tool.title, ...tool.annotations },
          },
          input => runMcpTool(tool, input),
        );
      }
      return server;
    },
    // A request the SDK refuses (a body that is not JSON, a header the protocol requires and is missing) or fails to
    // serve: it answers the caller itself, and this is the only trace the log gets of why.
    {
      logger: sdkLogger,
      onerror: error => void logger.warn(`MCP request not served: ${error.message}`, { stack: error.stack }),
    },
  );
  const serve = toNodeHandler(
    {
      // The SDK's headers are written last and win over any set on the response before: its streams would leave with
      // `no-cache, no-transform`. So each of its answers gets the cache rule on the way out.
      fetch: async (request, options): Promise<Response> => {
        const response = await handler.fetch(request, options);
        response.headers.set('Cache-Control', CONSTANTS.MCP.CACHE_CONTROL);
        return response;
      },
    },
    {
      maxRequestBodySize: CONSTANTS.MCP.MAX_BODY_BYTES,
      onerror: error => void logger.error('The MCP server failed to answer', { stack: error.stack }),
    },
  );

  return async (ctx: Context, next: Next): Promise<void> => {
    if (ctx.path !== CONSTANTS.MCP.PATH) {
      await next();
      return;
    }
    // The header's value stays out of the message, which the log keeps: whoever sends the request writes it.
    if (ctx.get('Origin') !== '') {
      throw new ForbiddenError('The MCP server takes no calls from a web page: the request carries an Origin header');
    }
    if (!carriesBearerToken(ctx.get('Authorization'), config.token)) {
      throw new UnauthorizedError(
        'The MCP server needs its token, in Authorization: Bearer <token>',
        CONSTANTS.MCP.TOKEN.CHALLENGE,
      );
    }
    delete ctx.req.headers.authorization;
    // For the answers the adapter writes without the SDK: a body over the limit, a request it cannot read.
    ctx.set('Cache-Control', CONSTANTS.MCP.CACHE_CONTROL);
    ctx.respond = false;
    await serve(ctx.req, ctx.res);
  };
}
