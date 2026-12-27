import type { Server } from 'node:http';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '@app';
import { RecordOutcomeTool } from '@mcp';
import { outcomeRepository, recipeRepository } from '@repositories';
import { closeServer, listenOnLoopback } from '../support/loopback-server.ts';
import { sampleOutcome } from '../support/sample-outcome.ts';
import { sampleSavedRecipe } from '../support/sample-recipe.ts';

// Through the real Koa app, on a real port: what matters here is how the path and the body become what the service is
// asked. Only the repositories are replaced: their own specs run on a real Postgres.
describe('Given the routes of the outcomes', () => {
  let server: Server;

  beforeAll(async () => {
    server = await listenOnLoopback(createApp());
  });

  afterAll(async () => {
    await closeServer(server);
  });

  beforeEach(() => {
    vi.spyOn(outcomeRepository, 'put').mockResolvedValue();
    vi.spyOn(outcomeRepository, 'remove').mockResolvedValue();
    vi.spyOn(recipeRepository, 'find').mockImplementation(async id =>
      Promise.resolve(id === 'unknown' ? undefined : sampleSavedRecipe({ id, outcomes: [sampleOutcome()] })),
    );
  });

  describe('When PUT /api/recipes/:id/outcomes/:day', () => {
    it('Then the outcome is saved for that day, and the answer is the recipe, which no cache keeps', async () => {
      expect.assertions(4);

      const response = await request(server)
        .put('/api/recipes/soup/outcomes/2026-12-20')
        .send({ rating: 'ok', note: 'Less salt' });

      expect(response.status).toBe(200);
      expect(response.headers['cache-control']).toBe('no-store');
      expect(response.body).toMatchObject({
        id: 'soup',
        steps: [{ section: 'The soup' }, { kind: 'taste' }],
        outcomes: [{ day: '2026-12-20', rating: 'ok', note: 'Less salt' }],
      });
      expect(outcomeRepository.put).toHaveBeenCalledExactlyOnceWith('soup', {
        day: '2026-12-20',
        rating: 'ok',
        note: 'Less salt',
      });
    });

    it('Then without a note there is none any more', async () => {
      expect.assertions(1);

      await request(server).put('/api/recipes/soup/outcomes/2026-12-20').send({ rating: 'good' });

      expect(outcomeRepository.put).toHaveBeenCalledExactlyOnceWith('soup', {
        day: '2026-12-20',
        rating: 'good',
        note: null,
      });
    });

    it.each([
      ['no body', '2026-12-20', undefined],
      ['no rating', '2026-12-20', { note: 'Less salt' }],
      ['a rating that does not exist', '2026-12-20', { rating: 'perfect' }],
      ['a note that is not a text', '2026-12-20', { rating: 'ok', note: ['Less salt'] }],
      ['a blank note', '2026-12-20', { rating: 'ok', note: ' ' }],
      ['a day in the body', '2026-12-20', { rating: 'ok', day: '2026-12-21' }],
      ['what is not a day', '2026-12-32', { rating: 'ok' }],
      ['a day still to come', '2999-01-01', { rating: 'ok' }],
    ])('Then %s is a 400, and nothing is saved', async (_case, day, body) => {
      expect.assertions(2);

      const response = await request(server).put(`/api/recipes/soup/outcomes/${day}`).send(body);

      expect(response.status).toBe(400);
      expect(outcomeRepository.put).not.toHaveBeenCalled();
    });

    it('Then a wrong day gets the message Claude gets from record_outcome (M3)', async () => {
      expect.assertions(2);

      const response = await request(server).put('/api/recipes/soup/outcomes/today').send({ rating: 'ok' });
      const { message } = response.body as { message: string };

      expect(message).toMatch(/^day is not a day: /);
      await expect(
        new RecordOutcomeTool().run({ id: 'soup', day: 'today', rating: 'ok', note: null }),
      ).rejects.toMatchObject({ message });
    });

    it('Then a recipe that does not exist is a 404, and nothing is saved', async () => {
      expect.assertions(2);

      const response = await request(server).put('/api/recipes/unknown/outcomes/2026-12-20').send({ rating: 'ok' });

      expect(response.status).toBe(404);
      expect(outcomeRepository.put).not.toHaveBeenCalled();
    });
  });

  describe('When DELETE /api/recipes/:id/outcomes/:day', () => {
    it('Then that day is forgotten, and the answer is the recipe', async () => {
      expect.assertions(3);

      const response = await request(server).delete('/api/recipes/soup/outcomes/2026-12-20');

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({ id: 'soup', outcomes: [{ day: '2026-12-20' }] });
      expect(outcomeRepository.remove).toHaveBeenCalledExactlyOnceWith('soup', '2026-12-20');
    });

    it.each([
      ['what is not a day', '/api/recipes/soup/outcomes/2026-02-30', 400],
      ['a recipe that does not exist', '/api/recipes/unknown/outcomes/2026-12-20', 404],
    ])('Then %s is an error that says so', async (_case, path, status) => {
      expect.assertions(1);

      const response = await request(server).delete(path);

      expect(response.status).toBe(status);
    });
  });
});
