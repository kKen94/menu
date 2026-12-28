import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '@app';
import { alarmRepository, homeRepository } from '@repositories';
import { TIMER_ID } from '../mocks/alarm.mock.ts';
import { HOME_SECRET } from '../mocks/secret.mock.ts';
import { type FakeHome, startFakeHome } from '../support/fake-home.ts';
import { closeServer, listenOnLoopback } from '../support/loopback-server.ts';
import { sampleNewAlarm } from '../support/sample-alarm.ts';

// Through the real Koa app, on a real port, with a Home Assistant of its own whose automation sends the receipts back to
// that port, as docs/home-assistant.md says. Only the repositories are replaced: each has a spec on a real Postgres.
describe('Given the routes of Home Assistant', () => {
  let server: Server;
  let home: FakeHome;
  /** The address the api keeps. */
  let kept: string | undefined;

  beforeAll(async () => {
    server = await listenOnLoopback(createApp());
    home = await startFakeHome();
  });

  afterAll(async () => {
    await closeServer(server);
    await closeServer(home.server);
  });

  beforeEach(() => {
    kept = undefined;
    home.heard = [];
    home.answer = { status: 200 };
    home.automation = async ({ receipt }): Promise<Response> =>
      fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/api/home/receipts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ receipt }),
      });
    vi.spyOn(homeRepository, 'webhook').mockImplementation(async () => Promise.resolve(kept));
    vi.spyOn(homeRepository, 'putWebhook').mockImplementation(async webhook => {
      kept = webhook;
      return Promise.resolve();
    });
    vi.spyOn(homeRepository, 'removeWebhook').mockImplementation(async () => {
      kept = undefined;
      return Promise.resolve();
    });
  });

  describe('When PUT, GET and DELETE /api/home', () => {
    it('Then it is connected once its automation answers, and never says its address', async () => {
      expect.assertions(8);

      const before = await request(server).get('/api/home');
      const connecting = await request(server).put('/api/home').send({ webhook: home.webhook });
      const after = await request(server).get('/api/home');

      expect(before.body).toStrictEqual({ connected: false });
      expect(connecting.status).toBe(204);
      expect(home.heard).toStrictEqual([{ event: 'connected', receipt: expect.any(String) }]);
      expect(after.status).toBe(200);
      expect(after.body).toStrictEqual({ connected: true });
      expect(after.text).not.toContain(HOME_SECRET);

      const disconnecting = await request(server).delete('/api/home');

      expect(disconnecting.status).toBe(204);
      expect(kept).toBeUndefined();
    });

    it('Then one that refuses the api is a 400, and nothing is kept', async () => {
      expect.assertions(3);
      home.answer = { status: 405 };

      const response = await request(server).put('/api/home').send({ webhook: home.webhook });

      expect(response.status).toBe(400);
      expect(response.text).not.toContain(HOME_SECRET);
      expect(kept).toBeUndefined();
    });

    it.each([
      ['no body', undefined],
      ['an address that is not a text', { webhook: 12 }],
      ['the address of something else', { webhook: 'http://127.0.0.1/api/services/lock/unlock' }],
      ['a field nobody knows', { webhook: 'http://127.0.0.1/api/webhook/a-secret-name', token: 'mine' }],
    ])('Then %s is a 400, and nothing is kept', async (_case, body) => {
      expect.assertions(2);

      const response = await request(server).put('/api/home').send(body);

      expect(response.status).toBe(400);
      expect(kept).toBeUndefined();
    });
  });

  describe('When a timer starts and is stopped', () => {
    beforeEach(() => {
      vi.spyOn(alarmRepository, 'put').mockResolvedValue();
      vi.spyOn(alarmRepository, 'remove').mockResolvedValue(true);
    });

    it('Then it hears of both, and the answer says that it has the timer', async () => {
      expect.assertions(4);
      kept = home.webhook;

      const starting = await request(server)
        .put(`/api/alarms/${TIMER_ID}`)
        .send(sampleNewAlarm({ runningTitle: 'Soup', runningBody: 'Step 3: let it simmer' }));
      const stopping = await request(server).delete(`/api/alarms/${TIMER_ID}`);

      expect(starting.status).toBe(200);
      expect(starting.body).toStrictEqual({ home: 'taken' });
      expect(stopping.status).toBe(204);
      expect(home.heard).toMatchObject([
        { event: 'timer_started', id: TIMER_ID, title: 'Soup', body: 'Step 3: let it simmer' },
        { event: 'timer_cancelled', id: TIMER_ID },
      ]);
    });

    it('Then when it refuses, the alarm is set all the same, and the answer says that it does not have it', async () => {
      expect.assertions(3);
      kept = home.webhook;
      home.answer = { status: 405 };

      const starting = await request(server).put(`/api/alarms/${TIMER_ID}`).send(sampleNewAlarm());
      await request(server).delete(`/api/alarms/${TIMER_ID}`);

      expect(starting.status).toBe(200);
      expect(starting.body).toStrictEqual({ home: 'no_answer' });
      expect(alarmRepository.put).toHaveBeenCalledOnce();
    });
  });

  describe('When POST /api/home/receipts', () => {
    it.each([
      [404, 'one nobody waits for', { receipt: TIMER_ID }],
      [400, 'no receipt at all', {}],
    ])('Then the answer is a %i for %s', async (status, _case, body) => {
      expect.assertions(1);

      const response = await request(server).post('/api/home/receipts').send(body);

      expect(response.status).toBe(status);
    });
  });
});
