import type { Server } from 'node:http';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '@app';
import { newPushKeys } from '@helpers';
import { pushRepository } from '@repositories';
import { closeServer, listenOnLoopback } from '../support/loopback-server.ts';
import { sampleBrowser } from '../support/sample-push.ts';

// Through the real Koa app, on a real port: what matters here is how the body becomes what the service is asked, and that
// the secret key never leaves. Only the repository is replaced: its own spec runs on a real Postgres.
describe('Given the routes of the notifications', () => {
  let server: Server;
  const keys = newPushKeys();

  beforeAll(async () => {
    server = await listenOnLoopback(createApp());
  });

  afterAll(async () => {
    await closeServer(server);
  });

  beforeEach(() => {
    vi.spyOn(pushRepository, 'keys').mockResolvedValue(keys);
    vi.spyOn(pushRepository, 'putDevice').mockResolvedValue();
  });

  describe('When GET /api/push/key', () => {
    it('Then the answer is the public key alone', async () => {
      expect.assertions(2);

      const response = await request(server).get('/api/push/key');

      expect(response.status).toBe(200);
      expect(response.body).toStrictEqual({ publicKey: keys.publicKey });
    });
  });

  describe('When PUT /api/push/device', () => {
    it('Then the device is remembered, and there is nothing to answer', async () => {
      expect.assertions(2);
      const { device } = sampleBrowser();

      const response = await request(server).put('/api/push/device').send(device);

      expect(response.status).toBe(204);
      expect(pushRepository.putDevice).toHaveBeenCalledExactlyOnceWith(device);
    });

    it.each([
      ['no body', undefined],
      ['a device without its secret', { ...sampleBrowser().device, auth: undefined }],
      ['a field nobody knows', { ...sampleBrowser().device, expirationTime: null }],
      ['an address in the server’s own network', sampleBrowser({ endpoint: 'https://192.168.1.10/x' }).device],
    ])('Then %s is a 400, and it is not', async (_case, body) => {
      expect.assertions(2);

      const response = await request(server).put('/api/push/device').send(body);

      expect(response.status).toBe(400);
      expect(pushRepository.putDevice).not.toHaveBeenCalled();
    });
  });
});
