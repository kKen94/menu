import type { Server } from 'node:http';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '@app';
import { alarmService } from '@services';
import { TIMER_ID } from '../mocks/alarm.mock.ts';
import { closeServer, listenOnLoopback } from '../support/loopback-server.ts';
import { sampleNewAlarm } from '../support/sample-alarm.ts';

// Through the real Koa app, on a real port: what matters here is how the path and the body become what the service is
// asked. The service is replaced: its own spec checks the rules, which no request here is to break.
describe('Given the routes of the alarms', () => {
  let server: Server;

  beforeAll(async () => {
    server = await listenOnLoopback(createApp());
  });

  afterAll(async () => {
    await closeServer(server);
  });

  beforeEach(() => {
    vi.spyOn(alarmService, 'set').mockResolvedValue('not_connected');
    vi.spyOn(alarmService, 'cancel').mockResolvedValue();
  });

  describe('When PUT /api/alarms/:id', () => {
    it('Then the alarm is set, and the answer is what Home Assistant made of it', async () => {
      expect.assertions(3);
      const alarm = sampleNewAlarm({ runningTitle: 'Soup', runningBody: 'Step 3: let it simmer' });

      const response = await request(server).put(`/api/alarms/${TIMER_ID}`).send(alarm);

      expect(response.status).toBe(200);
      expect(response.body).toStrictEqual({ home: 'not_connected' });
      expect(alarmService.set).toHaveBeenCalledExactlyOnceWith(TIMER_ID, alarm);
    });

    it('Then what the timer is called while it runs can be left out', async () => {
      expect.assertions(2);

      const response = await request(server).put(`/api/alarms/${TIMER_ID}`).send(sampleNewAlarm());

      expect(response.status).toBe(200);
      expect(alarmService.set).toHaveBeenCalledExactlyOnceWith(TIMER_ID, expect.objectContaining(sampleNewAlarm()));
    });

    it.each([
      ['no body', undefined],
      ['a body without the seconds', { title: 'Timer: Soup', body: 'Let it simmer', path: '/ricette/soup' }],
      ['seconds that are not a whole number', { ...sampleNewAlarm(), seconds: 1.5 }],
      ['a title that is not a text', { ...sampleNewAlarm(), title: 12 }],
      ['a running title that is not a text', { ...sampleNewAlarm(), runningTitle: 12 }],
      ['a field nobody knows', { ...sampleNewAlarm(), sound: 'loud' }],
    ])('Then %s is a 400, and nothing is set', async (_case, body) => {
      expect.assertions(2);

      const response = await request(server).put(`/api/alarms/${TIMER_ID}`).send(body);

      expect(response.status).toBe(400);
      expect(alarmService.set).not.toHaveBeenCalled();
    });
  });

  describe('When DELETE /api/alarms/:id', () => {
    it('Then the alarm goes, and there is nothing to answer', async () => {
      expect.assertions(2);

      const response = await request(server).delete(`/api/alarms/${TIMER_ID}`);

      expect(response.status).toBe(204);
      expect(alarmService.cancel).toHaveBeenCalledExactlyOnceWith(TIMER_ID);
    });

    it('Then what is not an id is a 400 that says so', async () => {
      expect.assertions(2);
      vi.mocked(alarmService.cancel).mockRestore();

      const response = await request(server).delete('/api/alarms/soup');

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({ message: 'id is not a UUID in lower case' });
    });
  });
});
