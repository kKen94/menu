import { once } from 'node:events';
import { type IncomingHttpHeaders, type Server, createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { buffer } from 'node:stream/consumers';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { newPushKeys } from '@helpers';
import { PushIntegration } from '@integrations';
import { closeServer } from '../support/loopback-server.ts';
import { sampleBrowser } from '../support/sample-push.ts';

// Against a push service of its own, on this machine: what matters here is what leaves the api, and how an answer reads.
describe('Given a push service', () => {
  let server: Server;
  let endpoint: string;
  /** How the service answers. */
  let answer: { status: number; body?: string; headers?: Record<string, string> };
  /** What the service was sent. */
  let received: { method: string | undefined; url: string | undefined; headers: IncomingHttpHeaders; body: Buffer }[];

  beforeEach(async () => {
    answer = { status: 201 };
    received = [];
    server = createServer((request, response) => {
      void buffer(request).then(body => {
        received.push({ method: request.method, url: request.url, headers: request.headers, body });
        response.writeHead(answer.status, answer.headers).end(answer.body);
      });
    }).listen(0, '127.0.0.1');
    await once(server, 'listening');
    endpoint = `http://127.0.0.1:${(server.address() as AddressInfo).port}/a-device`;
  });

  afterEach(async () => {
    await closeServer(server);
  });

  describe('When a message is sent to one of its devices', () => {
    it('Then the service gets it encrypted for that device, to deliver at once, within the hour', async () => {
      expect.assertions(4);
      const { device, read } = sampleBrowser({ endpoint });
      const keys = newPushKeys();

      await expect(new PushIntegration().send(device, '{"title":"Ready"}', keys)).resolves.toBe(true);

      const [request] = received;

      expect(request).toMatchObject({
        method: 'POST',
        url: '/a-device',
        headers: {
          'content-encoding': 'aes128gcm',
          'content-type': 'application/octet-stream',
          ttl: '3600',
          urgency: 'high',
        },
      });
      expect(request?.headers.authorization).toMatch(new RegExp(`^vapid t=[\\w.-]+, k=${keys.publicKey}$`));
      expect(read(request?.body ?? Buffer.alloc(0))).toBe('{"title":"Ready"}');
    });

    it.each([404, 410])('Then a %i says that the device is gone', async status => {
      expect.assertions(1);
      answer = { status };

      await expect(new PushIntegration().send(sampleBrowser({ endpoint }).device, '{}', newPushKeys())).resolves.toBe(
        false,
      );
    });

    it('Then any other refusal is an error that says why, without the device’s address', async () => {
      expect.assertions(1);
      answer = { status: 403, body: '{"reason":"BadJwtToken"}' };

      await expect(new PushIntegration().send(sampleBrowser({ endpoint }).device, '{}', newPushKeys())).rejects.toThrow(
        new RegExp(`^127\\.0\\.0\\.1:\\d+ answered 403: \\{"reason":"BadJwtToken"\\}$`),
      );
    });

    it('Then it never follows the service to another address', async () => {
      expect.assertions(2);
      answer = { status: 307, headers: { Location: `${endpoint}/elsewhere` } };

      await expect(new PushIntegration().send(sampleBrowser({ endpoint }).device, '{}', newPushKeys())).rejects.toThrow(
        'fetch failed',
      );
      expect(received).toHaveLength(1);
    });
  });

  describe('When the service never answers', () => {
    it('Then the api gives up after five seconds', async () => {
      expect.assertions(2);
      const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(AbortSignal.abort(new Error('too long')));

      await expect(new PushIntegration().send(sampleBrowser({ endpoint }).device, '{}', newPushKeys())).rejects.toThrow(
        'too long',
      );
      expect(timeout).toHaveBeenCalledExactlyOnceWith(5_000);
    });
  });
});
