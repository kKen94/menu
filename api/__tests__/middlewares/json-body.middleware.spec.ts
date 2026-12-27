import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '@app';
import { shoppingRepository } from '@repositories';
import { closeServer, listenOnLoopback } from '../support/loopback-server.ts';

// Through the real Koa app: what matters is that no route reads what a page of another site can have the browser send
// without asking, which is a body of one of three kinds (the CORS-safelisted ones), or one that names no kind.
describe('Given a route that writes', () => {
  let server: Server;

  beforeAll(async () => {
    server = await listenOnLoopback(createApp());
  });

  afterAll(async () => {
    await closeServer(server);
  });

  beforeEach(() => {
    vi.spyOn(shoppingRepository, 'list').mockResolvedValue([]);
    vi.spyOn(shoppingRepository, 'usualAisle').mockResolvedValue(undefined);
    vi.spyOn(shoppingRepository, 'add').mockResolvedValue();
    vi.spyOn(shoppingRepository, 'removeTaken').mockResolvedValue();
  });

  describe('When the body is of a kind another site can send', () => {
    it.each([
      ['application/x-www-form-urlencoded', 'name=Bread'],
      ['text/plain', '{"name":"Bread"}'],
      ['text/plain;charset=UTF-8', '{"name":"Bread"}'],
      [
        'multipart/form-data; boundary=x',
        '--x\r\nContent-Disposition: form-data; name="name"\r\n\r\nBread\r\n--x--\r\n',
      ],
    ])('Then %s is a 415 with the error body, and nothing is written', async (type, body) => {
      expect.assertions(3);

      const response = await request(server).post('/api/shopping/items').set('Content-Type', type).send(body);

      expect(response.status).toBe(415);
      expect(response.body).toEqual({
        code: 415,
        name: 'UnsupportedMediaTypeError',
        message: 'The body of a request is JSON, with Content-Type: application/json',
      });
      expect(shoppingRepository.add).not.toHaveBeenCalled();
    });

    it('Then one that names no kind is not read: the route finds no name in it', async () => {
      expect.assertions(3);

      const { port } = server.address() as AddressInfo;
      const response = await fetch(`http://127.0.0.1:${port}/api/shopping/items`, {
        method: 'POST',
        body: new Blob(['{"name":"Bread"}']),
      });

      expect(response.status).toBe(400);
      await expect(response.json()).resolves.toMatchObject({
        errors: { validations: { name: ['name must be a string'] } },
      });
      expect(shoppingRepository.add).not.toHaveBeenCalled();
    });
  });

  describe('When the body is JSON', () => {
    it.each(['application/json', 'application/json; charset=utf-8'])('Then %s is read', async type => {
      expect.assertions(2);

      const response = await request(server)
        .post('/api/shopping/items')
        .set('Content-Type', type)
        .send('{"name":"Bread"}');

      expect(response.status).toBe(200);
      expect(shoppingRepository.add).toHaveBeenCalledOnce();
    });
  });

  describe('When there is no body', () => {
    it.each([
      ['nothing said about it', {}],
      ['a length of 0', { 'Content-Length': '0' }],
      ['a body of no length, in chunks', { 'Transfer-Encoding': 'chunked' }],
    ])('Then with %s the request goes on to its route', async (_case, headers) => {
      expect.assertions(2);

      const response = await request(server).delete('/api/shopping/taken').set(headers);

      expect(response.status).toBe(200);
      expect(shoppingRepository.removeTaken).toHaveBeenCalledOnce();
    });
  });
});
