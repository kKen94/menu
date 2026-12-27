import type { Server } from 'node:http';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '@app';
import { planRepository, recipeRepository } from '@repositories';
import { closeServer, listenOnLoopback } from '../support/loopback-server.ts';
import { sampleMeal } from '../support/sample-plan.ts';
import { sampleSavedRecipe } from '../support/sample-recipe.ts';

// Through the real Koa app, on a real port: what matters here is how a query string and a body become what the service is
// asked. Only the repositories are replaced: their own specs run on a real Postgres.
describe('Given the routes of the plan', () => {
  let server: Server;

  beforeAll(async () => {
    server = await listenOnLoopback(createApp());
  });

  afterAll(async () => {
    await closeServer(server);
  });

  beforeEach(() => {
    vi.spyOn(planRepository, 'list').mockResolvedValue([sampleMeal()]);
    vi.spyOn(planRepository, 'put').mockResolvedValue();
    vi.spyOn(recipeRepository, 'find').mockImplementation(async id =>
      Promise.resolve(id === 'unknown' ? undefined : sampleSavedRecipe({ id })),
    );
  });

  describe('When GET /api/plan', () => {
    it('Then it answers with the seven days from the one asked, which no cache keeps', async () => {
      expect.assertions(4);

      const response = await request(server).get('/api/plan').query({ from: '2026-12-28' });

      expect(response.status).toBe(200);
      expect(response.headers['cache-control']).toBe('no-store');
      expect(response.body).toMatchObject({
        days: [
          { day: '2026-12-28', lunch: { servings: 1, dishes: [{ id: 'toast', title: 'Toast' }] } },
          { day: '2026-12-29' },
          { day: '2026-12-30' },
          { day: '2026-12-31' },
          { day: '2027-01-01' },
          { day: '2027-01-02' },
          { day: '2027-01-03' },
        ],
      });
      expect(planRepository.list).toHaveBeenCalledExactlyOnceWith('2026-12-28', '2027-01-04');
    });

    it('Then without a day they are the ones of this week, from its Monday', async () => {
      expect.assertions(2);

      const response = await request(server).get('/api/plan');

      expect(response.status).toBe(200);
      expect(Temporal.PlainDate.from((response.body as { days: { day: string }[] }).days[0]?.day ?? '').dayOfWeek).toBe(
        1,
      );
    });

    it.each([
      ['a day that does not exist', { from: '2026-02-30' }],
      ['a day written another way', { from: '28/12/2026' }],
      ['nothing', { from: '' }],
      ['a field that does not exist', { week: '2026-12-28' }],
    ])('Then %s is a 400, and nothing is read', async (_case, query) => {
      expect.assertions(3);

      const response = await request(server).get('/api/plan').query(query);

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({ code: 400, name: 'BadRequestError' });
      expect(planRepository.list).not.toHaveBeenCalled();
    });
  });

  describe('When PATCH /api/plan/meals', () => {
    it('Then the meals are said to be as the body has them, and the seven days asked come back', async () => {
      expect.assertions(4);
      const meals = [
        { day: '2026-12-28', meal: 'lunch', servings: 4, recipes: ['stew', 'toast'] },
        { day: '2026-12-28', meal: 'dinner', recipes: ['stew'] },
        { day: '2026-12-29', meal: 'dinner', recipes: [] },
      ];

      const response = await request(server).patch('/api/plan/meals').query({ from: '2026-12-31' }).send({ meals });

      expect(response.status).toBe(200);
      expect((response.body as { days: { day: string }[] }).days[0]).toEqual({ day: '2026-12-31' });
      expect(planRepository.put).toHaveBeenCalledExactlyOnceWith([
        meals[0],
        { ...meals[1], servings: 2 },
        { ...meals[2], servings: 1 },
      ]);
      expect(planRepository.list).toHaveBeenCalledExactlyOnceWith('2026-12-31', '2027-01-07');
    });

    it('Then a recipe that does not exist is a 404, and nothing changes', async () => {
      expect.assertions(3);

      const response = await request(server)
        .patch('/api/plan/meals')
        .send({ meals: [{ day: '2026-12-28', meal: 'lunch', recipes: ['unknown'] }] });

      expect(response.status).toBe(404);
      expect(response.body).toMatchObject({ code: 404, message: 'There is no recipe with the id "unknown"' });
      expect(planRepository.put).not.toHaveBeenCalled();
    });

    it.each([
      ['no body', undefined],
      ['no meals', {}],
      ['an empty list of meals', { meals: [] }],
      ['meals that are not a list', { meals: { day: '2026-12-28', meal: 'lunch', recipes: [] } }],
      ['no meal at all', { meals: [null] }],
      ['a meal that does not exist', { meals: [{ day: '2026-12-28', meal: 'breakfast', recipes: [] }] }],
      ['a day that does not exist', { meals: [{ day: '2026-02-30', meal: 'lunch', recipes: [] }] }],
      ['no recipes', { meals: [{ day: '2026-12-28', meal: 'lunch' }] }],
      ['a recipe that is not an id', { meals: [{ day: '2026-12-28', meal: 'lunch', recipes: [7] }] }],
      ['too many servings', { meals: [{ day: '2026-12-28', meal: 'lunch', servings: 21, recipes: ['stew'] }] }],
      ['a field that does not exist', { meals: [{ day: '2026-12-28', meal: 'lunch', recipes: [], note: 'Out' }] }],
      [
        'the same meal twice',
        { meals: ['stew', 'toast'].map(id => ({ day: '2026-12-28', meal: 'lunch', recipes: [id] })) },
      ],
    ])('Then %s is a 400, and nothing changes', async (_case, body) => {
      expect.assertions(3);

      const response = await request(server).patch('/api/plan/meals').send(body);

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({ code: 400, name: 'BadRequestError' });
      expect(planRepository.put).not.toHaveBeenCalled();
    });
  });
});
