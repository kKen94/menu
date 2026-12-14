import type { Server } from 'node:http';
import Koa from 'koa';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { logger } from '@helpers';
import { errorMiddleware } from '@middlewares';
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
