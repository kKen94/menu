import { type Server, request as httpRequest } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import Koa from 'koa';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { createApp } from '@app';
import { CONSTANTS } from '@constants';
import { deps, initDeps } from '@deps';
import { LOG_FORMATS, logger } from '@helpers';
import { MCP_TOOLS } from '@mcp';
import { errorMiddleware, mcpMiddleware, requestContextMiddleware } from '@middlewares';
import type { Deps, McpTool } from '@models';
import { healthRepository, recipeRepository } from '@repositories';
import { closeServer, listenOnLoopback } from '../support/loopback-server.ts';
import { sampleRecipe, sampleStep } from '../support/sample-recipe.ts';

/** The token the app is configured with: a sentinel, which no log line may ever hold. */
const TOKEN = 'spec-mcp-token-0123456789abcdef-SENTINEL';
/** The protocol revision the server speaks, besides the 2025 ones. */
const MODERN = '2026-07-28';
/** What `check_service` answers while the database answers. */
const SERVICE_UP = { status: 'ok', version: '4.5.6-spec', database: 'ok' };

/**
 * The body and headers of a 2026-07-28 `tools/call`, as a client without the SDK sends it (scripts/smoke-test.sh).
 *
 * @param name - the tool.
 * @param args - its arguments.
 * @returns the headers and the body.
 */
function modernCall(name: string, args: Record<string, unknown>): { headers: Record<string, string>; body: object } {
  return {
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      'MCP-Protocol-Version': MODERN,
      'Mcp-Method': 'tools/call',
      'Mcp-Name': name,
    },
    body: {
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: {
        name,
        arguments: args,
        _meta: {
          'io.modelcontextprotocol/protocolVersion': MODERN,
          'io.modelcontextprotocol/clientCapabilities': {},
        },
      },
    },
  };
}

// Through the real app, on a real port, with the SDK's own client: what Claude does. Only the database is replaced.
describe('Given the api app with the MCP server on', () => {
  let server: Server;
  let bound: Deps;
  let url: URL;

  /**
   * Connects the SDK's client, as Claude does.
   *
   * @param modern - whether the client asks for the 2026-07-28 protocol first, or opens with the 2025 `initialize`.
   * @param authorization - the `Authorization` header it sends.
   * @returns the connected client: close it.
   */
  async function connect(modern: boolean, authorization = `Bearer ${TOKEN}`): Promise<Client> {
    const client = new Client(
      { name: 'menu-spec', version: '0.0.0' },
      modern ? { versionNegotiation: { mode: 'auto' } } : {},
    );
    await client.connect(
      new StreamableHTTPClientTransport(url, { requestInit: { headers: { Authorization: authorization } } }),
    );
    return client;
  }

  beforeAll(async () => {
    bound = deps();
    initDeps({ ...bound, environment: { ...bound.environment, appVersion: '4.5.6-spec' } });
    server = await listenOnLoopback(createApp({ mcp: { token: TOKEN, version: '4.5.6-spec' } }));
    url = new URL(`http://127.0.0.1:${(server.address() as AddressInfo).port}${CONSTANTS.MCP.PATH}`);
  });

  afterAll(async () => {
    await closeServer(server);
    initDeps(bound);
  });

  beforeEach(() => {
    vi.spyOn(healthRepository, 'ping').mockResolvedValue();
  });

  describe.each([
    ['the 2026-07-28 protocol', true, 'modern'],
    ['the 2025 initialize', false, 'legacy'],
  ])('When a client connects with %s and the token', (_protocol, modern, era) => {
    it(`Then it connects in the ${era} era, to the server named menu at the running version`, async () => {
      expect.assertions(2);
      const client = await connect(modern);

      expect(client.getProtocolEra()).toBe(era);
      expect(client.getServerVersion()).toMatchObject({ name: 'menu', version: '4.5.6-spec' });
      await client.close();
    });

    it('Then it lists every tool, each with its title, its four hints and its schemas', async () => {
      expect.assertions(2);
      const client = await connect(modern);

      const { tools } = await client.listTools();

      expect(tools.map(({ name }) => name)).toEqual([
        'check_service',
        'search_recipes',
        'get_recipe',
        'create_recipe',
        'update_recipe',
      ]);
      expect(tools[0]).toEqual(
        expect.objectContaining({
          name: 'check_service',
          title: 'Check the service',
          description: expect.stringContaining('changes nothing'),
          inputSchema: expect.objectContaining({ type: 'object', properties: {}, additionalProperties: false }),
          annotations: {
            title: 'Check the service',
            readOnlyHint: true,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: false,
          },
        }),
      );
      await client.close();
    });

    it('Then check_service answers with the service’s status, as structured content and as JSON text', async () => {
      expect.assertions(2);
      const client = await connect(modern);

      const result = await client.callTool({ name: 'check_service', arguments: {} });

      expect(result.structuredContent).toEqual(SERVICE_UP);
      expect(result.content).toEqual([{ type: 'text', text: JSON.stringify(SERVICE_UP) }]);
      await client.close();
    });
  });

  describe('When a request is not for /mcp', () => {
    it('Then the MCP server lets it through to the routes', async () => {
      expect.assertions(2);

      const response = await request(server).get('/api/health');

      expect(response.status).toBe(200);
      expect(response.body).toEqual(SERVICE_UP);
    });
  });

  describe('When a client asks what the server can do', () => {
    it('Then the tools are said never to change while it listens, since each request gets a new server', async () => {
      expect.assertions(1);
      const client = await connect(true);

      expect(client.getServerCapabilities()?.tools).toEqual({ listChanged: false });
      await client.close();
    });
  });

  describe('When check_service is called while the database does not answer', () => {
    it('Then the call is a tool error that says so and to try again, and the log keeps the cause', async () => {
      expect.assertions(2);
      vi.spyOn(healthRepository, 'ping').mockRejectedValue(new Error('connect ECONNREFUSED 127.0.0.1:5432'));
      const errorLog = vi.spyOn(logger, 'error');
      const client = await connect(true);

      const result = await client.callTool({ name: 'check_service', arguments: {} });

      expect(result).toMatchObject({
        isError: true,
        content: [{ type: 'text', text: `The database does not answer. ${CONSTANTS.MCP.ERROR_HINTS.SERVER}` }],
      });
      expect(errorLog.mock.calls).toEqual([
        [
          'MCP check_service failed',
          expect.objectContaining({
            status: 503,
            cause: expect.stringMatching(/^Error: connect ECONNREFUSED 127\.0\.0\.1:5432\n/),
          }),
        ],
      ]);
      await client.close();
    });
  });

  describe('When check_service is called with an argument it does not take', () => {
    it('Then the SDK refuses the call before the tool runs', async () => {
      expect.assertions(2);
      const ping = vi.spyOn(healthRepository, 'ping').mockResolvedValue();
      const client = await connect(true);

      const result = await client.callTool({ name: 'check_service', arguments: { verbose: true } });

      expect(result).toMatchObject({ isError: true, content: [{ text: expect.stringContaining('verbose') }] });
      expect(ping).not.toHaveBeenCalled();
      await client.close();
    });
  });

  describe('When a recipe that breaks the rules is saved', () => {
    it('Then the tool error says every problem and what to do, and the database is never asked', async () => {
      expect.assertions(2);
      const insert = vi.spyOn(recipeRepository, 'insert').mockResolvedValue(true);
      const client = await connect(true);
      const recipe = sampleRecipe({ tags: ['Soup', ''], steps: [sampleStep({ kind: 'taste', heatLevel: 12 })] });

      const result = await client.callTool({ name: 'create_recipe', arguments: { ...recipe } });

      expect(result).toMatchObject({
        isError: true,
        content: [
          {
            type: 'text',
            text:
              'tags.1 is blank: write it, or leave it out; ' +
              'steps.0.heatLevel is 12: the heat level goes from 1 to 9, in whole numbers. ' +
              CONSTANTS.MCP.ERROR_HINTS.REQUEST,
          },
        ],
      });
      expect(insert).not.toHaveBeenCalled();
      await client.close();
    });
  });

  describe('When a tool is called while a request is served', () => {
    it('Then its log line carries the request’s id, as the access line does', async () => {
      expect.assertions(1);
      const stamped: unknown[] = [];
      vi.spyOn(logger, 'http').mockImplementation((message: unknown) => {
        // The JSON format stamps the id of the request being served: run here, it reads the context of the call.
        const info = LOG_FORMATS.json.transform({ level: 'http', message });
        if (String(message).startsWith('MCP ') && typeof info !== 'boolean') stamped.push(info['requestId']);
        return logger;
      });
      const { headers, body } = modernCall('check_service', {});

      const response = await request(server)
        .post(CONSTANTS.MCP.PATH)
        .set(headers)
        .set('Authorization', `Bearer ${TOKEN}`)
        .send(body);

      expect(stamped).toEqual([response.headers['x-request-id']]);
    });
  });

  describe('When a client without the SDK calls a tool with the 2026-07-28 headers', () => {
    it('Then the answer is one JSON body with the result, which no cache keeps', async () => {
      expect.assertions(4);
      const { headers, body } = modernCall('check_service', {});

      const response = await request(server)
        .post(CONSTANTS.MCP.PATH)
        .set(headers)
        .set('Authorization', `Bearer ${TOKEN}`)
        .send(body);

      expect(response.status).toBe(200);
      expect(response.headers['content-type']).toMatch(/^application\/json/);
      expect(response.headers['cache-control']).toBe('no-store, no-transform');
      expect(response.body).toMatchObject({ jsonrpc: '2.0', id: 1, result: { structuredContent: SERVICE_UP } });
    });
  });

  describe('When a 2025 client opens with initialize', () => {
    it('Then the SDK answers on a stream, which no cache keeps and no proxy changes, like every other answer', async () => {
      expect.assertions(3);

      const response = await request(server)
        .post(CONSTANTS.MCP.PATH)
        .set('Content-Type', 'application/json')
        .set('Accept', 'application/json, text/event-stream')
        .set('Authorization', `Bearer ${TOKEN}`)
        .send({
          jsonrpc: '2.0',
          id: 1,
          method: 'initialize',
          params: { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'spec', version: '0' } },
        });

      expect(response.status).toBe(200);
      expect(response.headers['content-type']).toMatch(/^text\/event-stream/);
      expect(response.headers['cache-control']).toBe('no-store, no-transform');
    });
  });

  describe('When a request does not carry the token', () => {
    it.each([
      ['no Authorization header', undefined],
      ['another token of the same length', `Bearer ${TOKEN.slice(0, -1)}X`],
      ['the token without its last character', `Bearer ${TOKEN.slice(0, -1)}`],
      ['the token with one more character', `Bearer ${TOKEN}X`],
      ['the token in another case', `Bearer ${TOKEN.toLowerCase()}`],
      ['the token without the scheme', TOKEN],
      ['the token with another scheme', `Basic ${TOKEN}`],
    ])('Then %s gets a 401 with the Bearer challenge, before the SDK reads anything', async (_case, authorization) => {
      expect.assertions(4);
      vi.spyOn(logger, 'warn').mockReturnValue(logger);
      const { headers, body } = modernCall('check_service', {});
      const call = request(server).post(CONSTANTS.MCP.PATH).set(headers);
      if (authorization !== undefined) call.set('Authorization', authorization);

      const response = await call.send(body);

      expect(response.status).toBe(401);
      expect(response.headers['www-authenticate']).toBe('Bearer');
      expect(response.headers['cache-control']).toBe('no-store');
      expect(response.body).toEqual({
        code: 401,
        name: 'UnauthorizedError',
        message: 'The MCP server needs its token, in Authorization: Bearer <token>',
      });
    });

    it('Then a token in the URL counts for nothing', async () => {
      expect.assertions(1);
      vi.spyOn(logger, 'warn').mockReturnValue(logger);
      const { headers, body } = modernCall('check_service', {});

      const response = await request(server)
        .post(`${CONSTANTS.MCP.PATH}?token=${TOKEN}&access_token=${TOKEN}`)
        .set(headers)
        .send(body);

      expect(response.status).toBe(401);
    });

    it.each(['GET', 'DELETE', 'HEAD'])('Then a %s gets the 401 too, not the SDK’s 405', async method => {
      expect.assertions(1);
      vi.spyOn(logger, 'warn').mockReturnValue(logger);

      const response = await request(server)[method === 'GET' ? 'get' : method === 'DELETE' ? 'delete' : 'head'](
        CONSTANTS.MCP.PATH,
      );

      expect(response.status).toBe(401);
    });

    it('Then a client of the SDK cannot connect', async () => {
      expect.assertions(1);
      vi.spyOn(logger, 'warn').mockReturnValue(logger);

      await expect(connect(true, `Bearer ${TOKEN.slice(0, -1)}X`)).rejects.toThrow();
    });
  });

  describe('When a request comes from a web page', () => {
    it.each(['https://evil.example', 'null', 'http://127.0.0.1:4200'])(
      'Then Origin: %s gets a 403 even with the token, and neither the answer nor the log repeats it',
      async origin => {
        expect.assertions(4);
        const warnLog = vi.spyOn(logger, 'warn').mockReturnValue(logger);
        const { headers, body } = modernCall('check_service', {});

        const response = await request(server)
          .post(CONSTANTS.MCP.PATH)
          .set(headers)
          .set('Authorization', `Bearer ${TOKEN}`)
          .set('Origin', origin)
          .send(body);

        expect(response.status).toBe(403);
        expect(response.headers['cache-control']).toBe('no-store');
        expect(response.body).toEqual({
          code: 403,
          name: 'ForbiddenError',
          message: 'The MCP server takes no calls from a web page: the request carries an Origin header',
        });
        // Whoever sends the request writes the header: copied into the log, it could fill it or forge its lines.
        expect(warnLog.mock.calls).toEqual([
          [
            'Request refused: The MCP server takes no calls from a web page: the request carries an Origin header',
            { requestId: expect.any(String), status: 403 },
          ],
        ]);
      },
    );
  });

  describe('When a request with the token uses a method the server does not serve', () => {
    it.each(['GET', 'DELETE'])('Then a %s gets the SDK’s 405, which the error boundary leaves alone', async method => {
      expect.assertions(3);
      const warnLog = vi.spyOn(logger, 'warn');

      const response = await request(server)
        [method === 'GET' ? 'get' : 'delete'](CONSTANTS.MCP.PATH)
        .set('Authorization', `Bearer ${TOKEN}`);

      expect(response.status).toBe(405);
      expect(response.headers['allow']).toBe('POST');
      expect(warnLog.mock.calls.map(([message]) => message)).not.toContainEqual(
        expect.stringMatching(/^Request refused/),
      );
    });
  });

  describe('When a request with the token is refused by the SDK', () => {
    it('Then a body that is not JSON gets a 415, and the log says why', async () => {
      expect.assertions(2);
      const warnLog = vi.spyOn(logger, 'warn');

      const response = await request(server)
        .post(CONSTANTS.MCP.PATH)
        .set('Content-Type', 'text/plain')
        .set('Authorization', `Bearer ${TOKEN}`)
        .send('tools/list');

      expect(response.status).toBe(415);
      expect(warnLog).toHaveBeenCalledWith(
        'MCP request not served: Unsupported Media Type: Content-Type must be application/json',
        { stack: expect.any(String) },
      );
    });

    it('Then a 2026-07-28 call without the Mcp-Method header gets a 400, and the log says why', async () => {
      expect.assertions(3);
      const warnLog = vi.spyOn(logger, 'warn');
      const { headers, body } = modernCall('check_service', {});
      const { 'Mcp-Method': _left, ...withoutMethod } = headers;

      const response = await request(server)
        .post(CONSTANTS.MCP.PATH)
        .set(withoutMethod)
        .set('Authorization', `Bearer ${TOKEN}`)
        .send(body);

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({
        jsonrpc: '2.0',
        error: { message: expect.stringContaining('Mcp-Method') },
      });
      expect(warnLog).toHaveBeenCalledWith(expect.stringMatching(/^MCP request not served: Rejected inbound request/), {
        stack: expect.any(String),
      });
    });
  });

  describe('When the client goes away while it sends the body', () => {
    it('Then the failure to read it reaches the log', async () => {
      expect.assertions(1);
      const errorLog = vi.spyOn(logger, 'error');
      const { headers } = modernCall('check_service', {});

      const call = httpRequest(url, {
        method: 'POST',
        headers: { ...headers, Authorization: `Bearer ${TOKEN}`, 'Content-Length': '100' },
      });
      call.on('error', () => undefined);
      // Gone as soon as the server has the request, which by then waits for the rest of the 100 bytes it announced.
      server.once('request', () => call.destroy());

      call.write('{"jsonrpc":');
      await vi.waitFor(() => {
        if (errorLog.mock.calls.length === 0) throw new Error('not logged yet');
      });

      expect(errorLog).toHaveBeenCalledWith('The MCP server failed to answer', { stack: expect.any(String) });
    });
  });

  describe('When a request with the token has a body the SDK cannot take', () => {
    it('Then malformed JSON gets a JSON-RPC parse error', async () => {
      expect.assertions(2);
      vi.spyOn(logger, 'warn').mockReturnValue(logger);

      const response = await request(server)
        .post(CONSTANTS.MCP.PATH)
        .set('Content-Type', 'application/json')
        .set('Accept', 'application/json, text/event-stream')
        .set('Authorization', `Bearer ${TOKEN}`)
        .send('{"jsonrpc": "2.0",');

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({ jsonrpc: '2.0', error: { code: -32_700 } });
    });

    it('Then a body announced over 1 MiB gets a 413 before a byte of it is read, which no cache keeps', async () => {
      expect.assertions(2);
      vi.spyOn(logger, 'warn').mockReturnValue(logger);
      const { headers } = modernCall('check_service', {});

      // Only the headers go: the answer must come without the body, which a client still sending would never see.
      const answer = await new Promise<{ status?: number; cache?: string }>((resolve, reject) => {
        const call = httpRequest(url, {
          method: 'POST',
          headers: {
            ...headers,
            Authorization: `Bearer ${TOKEN}`,
            'Content-Length': String(CONSTANTS.MCP.MAX_BODY_BYTES + 1),
          },
        });
        call.once('response', response => {
          resolve({ status: response.statusCode, cache: response.headers['cache-control'] });
          response.resume();
          call.destroy();
        });
        call.once('error', reject);
        call.flushHeaders();
      });

      expect(answer.status).toBe(413);
      expect(answer.cache).toBe('no-store, no-transform');
    });
  });

  describe('When requests come and go, refused and served', () => {
    it('Then no log line and no console line ever holds the token', async () => {
      expect.assertions(2);
      const levels = ['error', 'warn', 'info', 'http', 'verbose', 'debug'] as const;
      const logged = levels.map(level => vi.spyOn(logger, level));
      const printed = (['log', 'info', 'warn', 'error', 'debug'] as const).map(method =>
        vi.spyOn(console, method).mockReturnValue(),
      );
      vi.spyOn(healthRepository, 'ping')
        .mockResolvedValueOnce()
        .mockRejectedValueOnce(new Error('connect ECONNREFUSED 127.0.0.1:5432'));
      const client = await connect(true);
      await client.callTool({ name: 'check_service', arguments: {} });
      await client.callTool({ name: 'check_service', arguments: {} });
      await client.close();
      const legacy = await connect(false);
      await legacy.close();
      await request(server).get(CONSTANTS.MCP.PATH).set('Authorization', `Bearer ${TOKEN}`);
      await request(server).post(CONSTANTS.MCP.PATH).set('Authorization', `Bearer ${TOKEN}x`).send({});
      await request(server).post(CONSTANTS.MCP.PATH).set('Origin', 'https://evil.example').send({});

      const lines = [...logged, ...printed].flatMap(spy => spy.mock.calls.map(call => JSON.stringify(call)));

      // First, that the lines were caught at all: an empty list would pass the second check too.
      expect(lines.length).toBeGreaterThan(5);
      expect(lines.filter(line => line.includes(TOKEN))).toEqual([]);
    });
  });
});

describe('Given the MCP middleware with a tool the SDK warns about', () => {
  let server: Server | undefined;

  afterEach(async () => {
    if (server) await closeServer(server);
    server = undefined;
  });

  describe('When a client lists the tools', () => {
    it('Then the SDK’s warning goes to the api’s log, never to the console', async () => {
      expect.assertions(2);
      const warnLog = vi.spyOn(logger, 'warn');
      const printed = vi.spyOn(console, 'warn').mockReturnValue();
      const badlyNamed: McpTool = {
        name: 'a name with spaces',
        title: 'Badly named',
        description: 'A tool whose name breaks the protocol’s rule, so the SDK warns.',
        inputSchema: z.object({}),
        outputSchema: z.object({}),
        annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
        run: () => Promise.resolve({}),
      };
      const koa = new Koa();
      koa.use(errorMiddleware);
      koa.use(requestContextMiddleware);
      koa.use(mcpMiddleware({ token: TOKEN, version: '0.0.0' }, [badlyNamed]));
      server = await listenOnLoopback(koa);
      const port = (server.address() as AddressInfo).port;
      const client = new Client({ name: 'menu-spec', version: '0.0.0' }, { versionNegotiation: { mode: 'auto' } });
      await client.connect(
        new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${port}${CONSTANTS.MCP.PATH}`), {
          requestInit: { headers: { Authorization: `Bearer ${TOKEN}` } },
        }),
      );

      await client.listTools();
      await client.close();

      expect(warnLog).toHaveBeenCalledWith(expect.stringMatching(/^MCP SDK: Tool name validation warning/));
      expect(printed).not.toHaveBeenCalled();
    });
  });
});

describe('Given the MCP middleware behind a recorder of the headers the SDK copies', () => {
  let server: Server | undefined;

  afterEach(async () => {
    if (server) await closeServer(server);
    server = undefined;
  });

  describe('When a call with the token is served', () => {
    it('Then the SDK copies the request’s headers without Authorization, so it never holds the token', async () => {
      expect.assertions(3);
      vi.spyOn(healthRepository, 'ping').mockResolvedValue();
      const copies: string[][] = [];
      const koa = new Koa();
      koa.use(errorMiddleware);
      // The SDK turns the request into a web Request by listing its headers: each listing is recorded, name by name.
      koa.use(async (ctx, next) => {
        ctx.req.headers = new Proxy(ctx.req.headers, {
          ownKeys: (target): (string | symbol)[] => {
            const names = Reflect.ownKeys(target);
            copies.push(names.map(String));
            return names;
          },
        });
        await next();
      });
      koa.use(requestContextMiddleware);
      koa.use(mcpMiddleware({ token: TOKEN, version: '0.0.0' }, MCP_TOOLS));
      server = await listenOnLoopback(koa);
      const { headers, body } = modernCall('check_service', {});

      const response = await request(server)
        .post(CONSTANTS.MCP.PATH)
        .set(headers)
        .set('Authorization', `Bearer ${TOKEN}`)
        .send(body);

      expect(response.status).toBe(200);
      expect(copies.length).toBeGreaterThan(0);
      expect(copies.flat()).not.toContain('authorization');
    });
  });
});

describe('Given the api app without the MCP server', () => {
  let server: Server;

  beforeAll(async () => {
    server = await listenOnLoopback(createApp());
  });

  afterAll(async () => {
    await closeServer(server);
  });

  describe('When a request reaches /mcp, as on a developer’s machine with no token', () => {
    it('Then it gets the api’s 404', async () => {
      expect.assertions(2);
      vi.spyOn(logger, 'warn').mockReturnValue(logger);

      const response = await request(server).post(CONSTANTS.MCP.PATH).set('Authorization', `Bearer ${TOKEN}`).send({});

      expect(response.status).toBe(404);
      expect(response.body).toEqual({ code: 404, name: 'NotFoundError', message: 'Cannot POST /mcp' });
    });
  });
});
