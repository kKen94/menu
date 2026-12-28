import { type Server, request as httpRequest } from 'node:http';
import type { AddressInfo } from 'node:net';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '@app';
import { CONSTANTS } from '@constants';
import { loadClientFiles } from '@helpers';
import { healthRepository } from '@repositories';
import { BUILD_FILES, OUTSIDE } from '../mocks/client-build.mock.ts';
import { type ClientBuild, writeClientBuild } from '../support/client-build.ts';
import { closeServer, listenOnLoopback } from '../support/loopback-server.ts';

/** What a raw request got back. */
interface RawAnswer {
  status: number;
  body: string;
}

/**
 * Sends a GET with the path exactly as written: supertest and fetch would resolve `..` and re-encode the path first,
 * and a hostile path must reach the api as an attacker would send it.
 *
 * @param server - the app's server.
 * @param path - the path, sent verbatim.
 * @returns the status and the body.
 */
async function rawGet(server: Server, path: string): Promise<RawAnswer> {
  const { port } = server.address() as AddressInfo;
  return new Promise((resolve, reject) => {
    const outgoing = httpRequest({ host: '127.0.0.1', port, path, method: 'GET' }, incoming => {
      const chunks: Buffer[] = [];
      incoming.on('data', (chunk: Buffer) => chunks.push(chunk));
      incoming.on('end', () => resolve({ status: incoming.statusCode ?? 0, body: Buffer.concat(chunks).toString() }));
    });
    outgoing.on('error', reject);
    outgoing.end();
  });
}

// Through the real Koa app, on a real port, with the middleware where app.ts registers it: after the routes.
describe('Given the api app serving the client’s build', () => {
  let build: ClientBuild;
  let server: Server;

  beforeAll(async () => {
    build = await writeClientBuild();
    server = await listenOnLoopback(createApp({ clientFiles: await loadClientFiles(build.dir) }));
  });

  afterAll(async () => {
    await closeServer(server);
    await build.remove();
  });

  beforeEach(() => {
    vi.spyOn(healthRepository, 'ping').mockResolvedValue();
  });

  describe('When a browser opens the app', () => {
    it('Then / gets index.html, asked for again each time, with its ETag, nosniff and a request id', async () => {
      expect.assertions(6);

      const response = await request(server).get('/');

      expect(response.status).toBe(200);
      expect(response.headers['content-type']).toBe('text/html; charset=utf-8');
      expect(response.headers['cache-control']).toBe(CONSTANTS.CLIENT_FILES.CACHE_REVALIDATE);
      expect(response.headers).toMatchObject({
        etag: expect.stringMatching(/^"/),
        'x-content-type-options': 'nosniff',
      });
      expect(response.headers['x-request-id']).toEqual(expect.any(String));
      expect(response.text).toBe(BUILD_FILES['index.html']);
    });

    it('Then a deep link gets index.html too, so a reload on a client route works', async () => {
      expect.assertions(2);

      const response = await request(server).get('/recipes/42');

      expect(response.status).toBe(200);
      expect(response.text).toBe(BUILD_FILES['index.html']);
    });

    it('Then a hashed script is kept for a year', async () => {
      expect.assertions(3);

      const response = await request(server).get('/main-ABCD2345.js');

      expect(response.status).toBe(200);
      expect(response.headers['content-type']).toBe('text/javascript; charset=utf-8');
      expect(response.headers['cache-control']).toBe(CONSTANTS.CLIENT_FILES.CACHE_IMMUTABLE);
    });

    it('Then the manifest is sent with its own type', async () => {
      expect.assertions(1);

      const response = await request(server).get('/manifest.webmanifest');

      expect(response.headers['content-type']).toBe('application/manifest+json; charset=utf-8');
    });
  });

  describe('When the browser already has the page', () => {
    it('Then a request with its ETag gets a 304 without a body', async () => {
      expect.assertions(2);
      const first = await request(server).get('/');

      const again = await request(server)
        .get('/')
        .set('If-None-Match', first.headers['etag'] ?? '');

      expect(again.status).toBe(304);
      expect(again.text).toBe('');
    });
  });

  describe('When a HEAD asks for the page', () => {
    it('Then it gets the headers and the length, and no body', async () => {
      expect.assertions(3);

      const response = await request(server).head('/');

      expect(response.status).toBe(200);
      expect(response.headers['content-length']).toBe(String(Buffer.byteLength(BUILD_FILES['index.html'])));
      expect(response.text).toBeUndefined();
    });
  });

  describe('When a route of the api answers', () => {
    it('Then /api/health gets the route’s JSON: the routes come before the pages', async () => {
      expect.assertions(2);

      const response = await request(server).get('/api/health');

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({ status: 'ok', database: 'ok' });
    });
  });

  describe('When nothing answers', () => {
    it.each([
      ['GET', '/missing.js'],
      ['GET', '/api/nope'],
      ['GET', '/API/nope'],
      ['GET', '/mcp'],
      ['GET', '/.well-known/oauth-protected-resource'],
      ['GET', '/.well-known/oauth-authorization-server'],
      ['POST', '/'],
      ['DELETE', '/index.html'],
    ])('Then %s %s gets the api’s 404 JSON, never the page, and no cache keeps it', async (method, path) => {
      expect.assertions(3);

      const response = await request(server)[method === 'GET' ? 'get' : method === 'POST' ? 'post' : 'delete'](path);

      expect(response.status).toBe(404);
      expect(response.body).toEqual({ code: 404, name: 'NotFoundError', message: `Cannot ${method} ${path}` });
      expect(response.headers['cache-control']).toBe('no-store');
    });
  });

  describe('When a path tries to leave the build’s folder', () => {
    it.each([
      '/../outside.html',
      '/..%2foutside.html',
      '/%2e%2e/outside.html',
      '/%2e%2e%2foutside.html',
      '/icons/..%2f..%2foutside.html',
      '/..\\outside.html',
      '/%5c..%5coutside.html',
      '//outside.html',
      '/linked.html',
      '/index.html%00',
      '/index.html%00.js',
      '/%09/../outside.html',
      '/%0a/../outside.html',
      '/%0d/../outside.html',
      '/%EF%BC%8E%EF%BC%8E/outside.html',
    ])('Then %s never gets the file next to the build, only the page or a 404', async path => {
      expect.assertions(2);

      const answer = await rawGet(server, path);

      expect(answer.body).not.toContain(OUTSIDE);
      expect(answer.status === 404 || (answer.status === 200 && answer.body === BUILD_FILES['index.html'])).toBe(true);
    });
  });
});
