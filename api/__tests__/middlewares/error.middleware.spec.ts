import type { Server } from 'node:http';
import Koa from 'koa';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { logger } from '@helpers';
import { errorMiddleware } from '@middlewares';
import { UnauthorizedError } from '@models';
import { closeServer, listenOnLoopback } from '../support/loopback-server.ts';

// A real Koa app with the boundary first and one middleware after it, for the cases the api's own routes cannot reach.
describe('Given the error boundary in front of a middleware', () => {
  let server: Server | undefined;

  afterEach(async () => {
    if (server) await closeServer(server);
    server = undefined;
  });

  describe('When the middleware leaves an error status other than 404 and no body', () => {
    it('Then the caller gets that status, with the error body instead of plain text', async () => {
      expect.assertions(2);
      const koa = new Koa();
      koa.use(errorMiddleware);
      koa.use(ctx => {
        ctx.status = 503;
      });
      server = await listenOnLoopback(koa);

      const response = await request(server).get('/anything');

      expect(response.status).toBe(503);
      expect(response.body).toEqual({ code: 503, name: 'ServiceUnavailableError', message: 'Service Unavailable' });
    });
  });

  describe('When the middleware throws something that is not an Error', () => {
    it('Then the caller gets a generic 500, and the log keeps what was thrown, as text', async () => {
      expect.assertions(2);
      const errorLog = vi.spyOn(logger, 'error');
      const koa = new Koa();
      koa.use(errorMiddleware);
      koa.use(() => {
        // eslint-disable-next-line @typescript-eslint/only-throw-error -- a library may throw a string: the boundary must handle it
        throw 'the upstream answered garbage';
      });
      server = await listenOnLoopback(koa);

      const response = await request(server).get('/anything');

      expect(response.body).toEqual({ code: 500, name: 'InternalServerError', message: 'Internal Server Error' });
      expect(errorLog.mock.calls).toEqual([
        ['Request failed', { requestId: undefined, status: 500, stack: 'the upstream answered garbage' }],
      ]);
    });
  });

  describe('When the middleware throws an error that wraps another one', () => {
    it.each([
      [
        'an Error',
        new Error('connect ECONNREFUSED 127.0.0.1:5432'),
        /^Error: connect ECONNREFUSED 127\.0\.0\.1:5432\n\s+at /,
      ],
      ['an Error without a stack', Object.assign(new Error('timeout'), { stack: undefined }), /^timeout$/],
      ['something that is not an Error', 'the pool is closed', /^the pool is closed$/],
      ['an object', { code: 'ECONNRESET', attempts: 3 }, /^\{ code: 'ECONNRESET', attempts: 3 \}$/],
    ])('Then the log keeps the cause too, when the cause is %s', async (_case, cause, expected) => {
      expect.assertions(2);
      const errorLog = vi.spyOn(logger, 'error');
      const koa = new Koa();
      koa.use(errorMiddleware);
      koa.use(() => {
        throw new Error('The database does not answer', { cause });
      });
      server = await listenOnLoopback(koa);

      const response = await request(server).get('/anything');

      expect(response.body).toEqual({ code: 500, name: 'InternalServerError', message: 'Internal Server Error' });
      expect(errorLog.mock.calls).toEqual([
        [
          'Request failed',
          {
            requestId: undefined,
            status: 500,
            stack: expect.stringMatching(/^Error: The database does not answer\n/),
            cause: expect.stringMatching(expected),
          },
        ],
      ]);
    });
  });

  describe('When the cause has a cause of its own, as Drizzle wraps the driver', () => {
    /**
     * Serves one request through the boundary, with a middleware that throws the given error.
     *
     * @param thrown - what the middleware throws.
     * @returns the `cause` the boundary logged.
     */
    async function loggedCause(thrown: Error): Promise<unknown> {
      const errorLog = vi.spyOn(logger, 'error');
      const koa = new Koa();
      koa.use(errorMiddleware);
      koa.use(() => {
        throw thrown;
      });
      server = await listenOnLoopback(koa);
      await request(server).get('/anything');
      // winston types logger.error with several overloads: the call is read as plain arguments.
      const [, meta] = (errorLog.mock.calls[0] ?? []) as unknown[];
      return (meta as { cause?: unknown } | undefined)?.cause;
    }

    it('Then the log follows the chain down to the driver’s error, which says what happened', async () => {
      expect.assertions(1);
      const refused = new Error('connect ECONNREFUSED 127.0.0.1:5432');
      const query = new Error('Failed query: select 1', { cause: refused });

      const cause = await loggedCause(new Error('The database does not answer', { cause: query }));

      expect(cause).toMatch(
        /^Error: Failed query: select 1\n[\s\S]*\nCaused by: Error: connect ECONNREFUSED 127\.0\.0\.1:5432\n/,
      );
    });

    it('Then a chain that loops on itself stops after five causes', async () => {
      expect.assertions(1);
      const looped = new Error('loops on itself');
      looped.cause = looped;

      const cause = await loggedCause(new Error('outer', { cause: looped }));

      expect(String(cause).match(/Error: loops on itself/g)).toHaveLength(5);
    });
  });

  describe('When an error leaves, whichever way it was made', () => {
    it.each([
      [
        'an error status without a body',
        (ctx: Koa.Context): void => {
          ctx.status = 503;
        },
      ],
      [
        'a thrown error',
        (): never => {
          throw new Error('The database is restarting');
        },
      ],
      [
        'an error status with its own body',
        (ctx: Koa.Context): void => {
          ctx.status = 409;
          ctx.body = { code: 409, name: 'ConflictError', message: 'The plan changed meanwhile' };
        },
      ],
    ])('Then %s leaves with Cache-Control: no-store, so no cache keeps it', async (_kind, middleware) => {
      expect.assertions(2);
      vi.spyOn(logger, 'error').mockReturnValue(logger);
      const koa = new Koa();
      koa.use(errorMiddleware);
      koa.use(middleware);
      server = await listenOnLoopback(koa);

      const response = await request(server).get('/anything');

      expect(response.status).toBeGreaterThanOrEqual(400);
      expect(response.headers['cache-control']).toBe('no-store');
    });
  });

  describe('When the middleware throws an error that carries headers', () => {
    it('Then the answer carries them with the error body, as a 401 carries its challenge', async () => {
      expect.assertions(3);
      vi.spyOn(logger, 'warn').mockReturnValue(logger);
      const koa = new Koa();
      koa.use(errorMiddleware);
      koa.use(() => {
        throw new UnauthorizedError('The token is missing', 'Bearer');
      });
      server = await listenOnLoopback(koa);

      const response = await request(server).post('/anything');

      expect(response.status).toBe(401);
      expect(response.headers['www-authenticate']).toBe('Bearer');
      expect(response.body).toEqual({ code: 401, name: 'UnauthorizedError', message: 'The token is missing' });
    });
  });

  describe('When the middleware writes the answer itself and tells Koa not to send one', () => {
    it('Then the boundary leaves it as written, and logs no refusal for it', async () => {
      expect.assertions(4);
      const warnLog = vi.spyOn(logger, 'warn');
      const koa = new Koa();
      koa.use(errorMiddleware);
      koa.use(ctx => {
        ctx.respond = false;
        ctx.res.writeHead(405, { 'Content-Type': 'application/json', Allow: 'POST' });
        ctx.res.end('{"written":"by the middleware"}');
      });
      server = await listenOnLoopback(koa);

      const response = await request(server).get('/anything');

      expect(response.status).toBe(405);
      expect(response.body).toEqual({ written: 'by the middleware' });
      expect(response.headers['allow']).toBe('POST');
      expect(warnLog).not.toHaveBeenCalled();
    });
  });

  describe('When the middleware answers 200', () => {
    it('Then the boundary adds no cache rule: that is the answer’s own', async () => {
      expect.assertions(2);
      const koa = new Koa();
      koa.use(errorMiddleware);
      koa.use(ctx => {
        ctx.body = { status: 'ok' };
      });
      server = await listenOnLoopback(koa);

      const response = await request(server).get('/anything');

      expect(response.status).toBe(200);
      expect(response.headers['cache-control']).toBeUndefined();
    });

    it.each([
      ['no cache rule leaves with no-store: the data can change at any moment', undefined, 'no-store'],
      ['a cache rule of its own keeps it', 'max-age=60', 'max-age=60'],
    ])('Then an answer of the api with %s', async (_case, rule, expected) => {
      expect.assertions(1);
      const koa = new Koa();
      koa.use(errorMiddleware);
      koa.use(ctx => {
        if (rule !== undefined) ctx.set('Cache-Control', rule);
        ctx.body = { status: 'ok' };
      });
      server = await listenOnLoopback(koa);

      const response = await request(server).get('/api/anything');

      expect(response.headers['cache-control']).toBe(expected);
    });
  });

  describe('When the middleware answers with a body', () => {
    it('Then the boundary leaves the answer alone', async () => {
      expect.assertions(2);
      const koa = new Koa();
      koa.use(errorMiddleware);
      koa.use(ctx => {
        ctx.status = 409;
        ctx.body = { code: 409, name: 'ConflictError', message: 'The plan changed meanwhile' };
      });
      server = await listenOnLoopback(koa);

      const response = await request(server).get('/anything');

      expect(response.status).toBe(409);
      expect(response.body).toEqual({ code: 409, name: 'ConflictError', message: 'The plan changed meanwhile' });
    });
  });
});
