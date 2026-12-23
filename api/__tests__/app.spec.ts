import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '@app';
import { deps, initDeps } from '@deps';
import { logger } from '@helpers';
import type { Deps } from '@models';
import { healthRepository } from '@repositories';
import { healthService } from '@services';
import { postHeadersOnly } from './support/headers-only-request.ts';
import { closeServer, listenOnLoopback } from './support/loopback-server.ts';

/** A version 4 UUID, which the api gives a request that brings no usable id. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** Waits until a spy has been called: the access line is logged when the response has gone out, after supertest reads it. */
async function calledOnce(spy: { mock: { calls: unknown[] } }): Promise<void> {
  await vi.waitFor(() => {
    if (spy.mock.calls.length === 0) throw new Error('not logged yet');
  });
}

// Through the real Koa app, on a real port: a Koa context faked in a unit test hides that setting a body turns a 404
// into a 200, and that routing-controllers parses the body before any of the api's middlewares but the first. Only the
// database is replaced: the repository's own spec runs on a real Postgres.
describe('Given the api app', () => {
  let server: Server;
  let bound: Deps;

  beforeAll(async () => {
    bound = deps();
    initDeps({ ...bound, environment: { ...bound.environment, appVersion: '1.2.3-spec' } });
    server = await listenOnLoopback(createApp());
  });

  afterAll(async () => {
    await closeServer(server);
    initDeps(bound);
  });

  beforeEach(() => {
    vi.spyOn(healthRepository, 'ping').mockResolvedValue();
  });

  describe('When GET /api/health', () => {
    it('Then it answers 200 with the status, the version, the database and a new request id', async () => {
      expect.assertions(3);

      const response = await request(server).get('/api/health');

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ status: 'ok', version: '1.2.3-spec', database: 'ok' });
      expect(response.headers['x-request-id']).toMatch(UUID);
    });
  });

  describe('When GET /api/health and the database does not answer', () => {
    it('Then it answers 503 with the error body, and the log keeps the driver’s error as the cause', async () => {
      expect.assertions(3);
      vi.spyOn(healthRepository, 'ping').mockRejectedValue(new Error('connect ECONNREFUSED 127.0.0.1:5432'));
      const errorLog = vi.spyOn(logger, 'error');

      const response = await request(server).get('/api/health');

      expect(response.status).toBe(503);
      expect(response.body).toEqual({
        code: 503,
        name: 'ServiceUnavailableError',
        message: 'The database does not answer',
      });
      expect(errorLog.mock.calls).toEqual([
        [
          'Request failed',
          {
            requestId: response.headers['x-request-id'],
            status: 503,
            stack: expect.stringMatching(/^ServiceUnavailableError: The database does not answer\n/),
            cause: expect.stringMatching(/^Error: connect ECONNREFUSED 127\.0\.0\.1:5432\n/),
          },
        ],
      ]);
    });
  });

  describe('When nothing answers the method and the path', () => {
    it.each([
      ['GET', '/api/nothing-here'],
      ['GET', '/'],
      ['DELETE', '/api/health'],
      ['PROPFIND', '/api/health'],
    ] as const)('Then %s %s is a 404 with the error body, not a 200 and not plain text', async (method, path) => {
      expect.assertions(4);

      const response =
        await request(server)[method === 'GET' ? 'get' : method === 'DELETE' ? 'delete' : 'propfind'](path);

      expect(response.status).toBe(404);
      expect(response.headers['content-type']).toMatch(/^application\/json/);
      expect(response.headers['allow'], 'a 404 does not list the methods the path answers').toBeUndefined();
      expect(response.body).toEqual({ code: 404, name: 'NotFoundError', message: `Cannot ${method} ${path}` });
    });
  });

  describe('When the body is not valid JSON', () => {
    it('Then it answers 400 with the error body', async () => {
      expect.assertions(2);

      const response = await request(server)
        .post('/api/health')
        .set('Content-Type', 'application/json')
        .send('{"broken":');

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({ code: 400, name: 'BadRequestError' });
    });
  });

  describe('When the JSON body is larger than 1 MB', () => {
    it('Then it answers 413 with the error body, before reading it', async () => {
      expect.assertions(2);

      const { port } = server.address() as AddressInfo;
      const answer = await postHeadersOnly(`http://127.0.0.1:${port}/api/health`, {
        'Content-Type': 'application/json',
        'Content-Length': String(1024 * 1024 + 1),
      });

      expect(answer.status).toBe(413);
      expect(JSON.parse(answer.body)).toEqual({
        code: 413,
        name: 'PayloadTooLargeError',
        message: 'request entity too large',
      });
    });
  });

  describe('When a service fails', () => {
    it('Then the caller gets a generic 500, and the real error is logged once, with its stack', async () => {
      expect.assertions(5);
      const report = vi.spyOn(healthService, 'report').mockImplementation(() => {
        throw new Error('connection to the database failed: password=not-a-real-one');
      });
      const errorLog = vi.spyOn(logger, 'error');

      const response = await request(server).get('/api/health');

      expect(response.status).toBe(500);
      expect(response.body).toEqual({ code: 500, name: 'InternalServerError', message: 'Internal Server Error' });
      expect(response.text).not.toContain('password');
      expect(report).toHaveBeenCalledTimes(1);
      expect(errorLog.mock.calls).toEqual([
        [
          'Request failed',
          {
            requestId: response.headers['x-request-id'],
            status: 500,
            stack: expect.stringMatching(/^Error: connection to the database failed: password=not-a-real-one\n\s+at /),
          },
        ],
      ]);
    });
  });

  describe('When the caller sends a request id', () => {
    it('Then a well-formed one is kept and sent back', async () => {
      expect.assertions(1);

      const response = await request(server).get('/api/health').set('X-Request-Id', 'abc12345-from-caller');

      expect(response.headers['x-request-id']).toBe('abc12345-from-caller');
    });

    it.each(['short', 'has spaces in it', 'x'.repeat(65), 'semi;colon-1234'])(
      'Then a malformed one (%j) is replaced with a new one',
      async inbound => {
        expect.assertions(1);

        const response = await request(server).get('/api/health').set('X-Request-Id', inbound);

        expect(response.headers['x-request-id']).toMatch(UUID);
      },
    );
  });

  describe('When a request has been served', () => {
    it.each([
      ['/api/health', 200],
      ['/api/nothing-here', 404],
    ])(
      'Then one access line is logged for GET %s, with the final status %i and the request id',
      async (path, status) => {
        expect.assertions(1);
        const accessLog = vi.spyOn(logger, 'http');

        const response = await request(server).get(path);
        await calledOnce(accessLog);

        expect(accessLog.mock.calls).toEqual([
          [`GET ${path} ${status}`, { requestId: response.headers['x-request-id'], durationMs: expect.any(Number) }],
        ]);
      },
    );
  });
});
