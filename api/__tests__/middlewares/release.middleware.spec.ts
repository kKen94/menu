import type { Server } from 'node:http';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '@app';
import { loadClientFiles } from '@helpers';
import { healthRepository } from '@repositories';
import { type ClientBuild, writeClientBuild } from '../support/client-build.ts';
import { closeServer, listenOnLoopback } from '../support/loopback-server.ts';

const TOKEN = 'a-token-only-for-this-spec-0123456789';

// Through the real Koa app, on a real port: what matters is where the middleware is among the others.
describe('Given the api app of a release', () => {
  let build: ClientBuild;
  let server: Server;

  beforeAll(async () => {
    build = await writeClientBuild();
    const clientFiles = await loadClientFiles(build.dir);
    server = await listenOnLoopback(
      createApp({ clientFiles, mcp: { token: TOKEN, version: '1.2.3-spec' }, release: '1.2.3-spec' }),
    );
  });

  afterAll(async () => {
    await closeServer(server);
    await build.remove();
  });

  beforeEach(() => {
    vi.spyOn(healthRepository, 'ping').mockResolvedValue();
  });

  describe('When the api answers, whatever it says', () => {
    it('Then a good answer says which release it comes from', async () => {
      expect.assertions(2);

      const response = await request(server).get('/api/health');

      expect(response.status).toBe(200);
      expect(response.headers['x-release']).toBe('1.2.3-spec');
    });

    it('Then so does a failure', async () => {
      expect.assertions(2);
      vi.spyOn(healthRepository, 'ping').mockRejectedValue(new Error('No database.'));

      const response = await request(server).get('/api/health');

      expect(response.status).toBe(503);
      expect(response.headers['x-release']).toBe('1.2.3-spec');
    });

    it('Then so does a refusal, which an app older than the api can get', async () => {
      expect.assertions(2);

      const response = await request(server).get('/api/no-longer-here');

      expect(response.status).toBe(404);
      expect(response.headers['x-release']).toBe('1.2.3-spec');
    });
  });

  describe('When something other than the api answers', () => {
    it.each([
      ['a page', '/', 200],
      ['the MCP server, which answers anybody', '/mcp', 401],
    ])('Then %s does not say it', async (_what, path, status) => {
      expect.assertions(2);

      const response = await request(server).get(path);

      expect(response.status).toBe(status);
      expect(response.headers['x-release']).toBeUndefined();
    });
  });
});
