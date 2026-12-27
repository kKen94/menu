import type { Server } from 'node:http';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '@app';
import { recipeRepository, shoppingRepository } from '@repositories';
import { closeServer, listenOnLoopback } from '../support/loopback-server.ts';
import { sampleIngredient, sampleSavedRecipe } from '../support/sample-recipe.ts';
import { sampleItem, sampleNewItem } from '../support/sample-shopping.ts';

// Through the real Koa app, on a real port: what matters here is how a path and a body become what the service is asked,
// and that every route answers with the whole list. Only the repositories are replaced: their own specs run on a real
// Postgres.
describe('Given the routes of the shopping list', () => {
  let server: Server;
  /** The list every route answers with. */
  const LIST = {
    items: [
      {
        id: 7,
        name: 'Peas',
        quantity: 150,
        unit: 'g',
        wholeOnly: false,
        aisle: 'shelf',
        status: 'to_buy',
        recipe: { id: 'soup', title: 'Soup', servings: 2 },
      },
    ],
  };

  beforeAll(async () => {
    server = await listenOnLoopback(createApp());
  });

  afterAll(async () => {
    await closeServer(server);
  });

  beforeEach(() => {
    const recipe = { id: 'soup', title: 'Soup', servings: 2 };
    vi.spyOn(shoppingRepository, 'list').mockResolvedValue([
      sampleItem({ id: 7, name: 'Peas', quantity: 150, unit: 'g', recipe }),
    ]);
    vi.spyOn(shoppingRepository, 'usualAisle').mockResolvedValue(undefined);
    vi.spyOn(shoppingRepository, 'add').mockResolvedValue();
    vi.spyOn(shoppingRepository, 'setStatuses').mockResolvedValue();
    vi.spyOn(shoppingRepository, 'removeTaken').mockResolvedValue();
    vi.spyOn(shoppingRepository, 'removeRecipe').mockResolvedValue();
  });

  describe('When GET /api/shopping', () => {
    it('Then it answers with the list, which no cache keeps', async () => {
      expect.assertions(3);

      const response = await request(server).get('/api/shopping');

      expect(response.status).toBe(200);
      expect(response.headers['cache-control']).toBe('no-store');
      expect(response.body).toStrictEqual(LIST);
    });
  });

  describe('When POST /api/shopping/items', () => {
    it('Then what the name says is to buy, for no recipe', async () => {
      expect.assertions(3);

      const response = await request(server).post('/api/shopping/items').send({ name: ' Paper towels ' });

      expect(response.status).toBe(200);
      expect(response.body).toStrictEqual(LIST);
      expect(shoppingRepository.add).toHaveBeenCalledExactlyOnceWith([sampleNewItem({ name: 'Paper towels' })]);
    });

    it.each([
      ['no body', undefined],
      ['no name', {}],
      ['a name that is not a text', { name: 3 }],
      ['a blank name', { name: ' ' }],
      ['a field that does not exist', { name: 'Bread', aisle: 'shelf' }],
    ])('Then %s is a 400, and nothing is added', async (_case, body) => {
      expect.assertions(3);

      const response = await request(server).post('/api/shopping/items').send(body);

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({ code: 400, name: 'BadRequestError' });
      expect(shoppingRepository.add).not.toHaveBeenCalled();
    });
  });

  describe('When PATCH /api/shopping/items', () => {
    it('Then the lines are said to be as the body has them', async () => {
      expect.assertions(3);
      const items = [
        { id: 7, status: 'taken' },
        { id: 8, status: 'to_buy' },
      ];

      const response = await request(server).patch('/api/shopping/items').send({ items });

      expect(response.status).toBe(200);
      expect(response.body).toStrictEqual(LIST);
      expect(shoppingRepository.setStatuses).toHaveBeenCalledExactlyOnceWith(items);
    });

    it.each([
      ['no items', {}],
      ['items that are not a list', { items: { id: 7, status: 'taken' } }],
      ['an item that is not one', { items: [7] }],
      ['no item at all', { items: [null] }],
      ['a status that does not exist', { items: [{ id: 7, status: 'gone' }] }],
      ['an id that is not a number', { items: [{ id: '7', status: 'taken' }] }],
      ['a part of an id', { items: [{ id: 7.5, status: 'taken' }] }],
      ['a field that does not exist', { items: [{ id: 7, status: 'taken', name: 'Peas' }] }],
      ['the same line twice', { items: ['taken', 'to_buy'].map(status => ({ id: 7, status })) }],
    ])('Then %s is a 400, and nothing changes', async (_case, body) => {
      expect.assertions(3);

      const response = await request(server).patch('/api/shopping/items').send(body);

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({ code: 400, name: 'BadRequestError' });
      expect(shoppingRepository.setStatuses).not.toHaveBeenCalled();
    });
  });

  describe('When DELETE /api/shopping/taken', () => {
    it('Then what is taken leaves the list', async () => {
      expect.assertions(3);

      const response = await request(server).delete('/api/shopping/taken');

      expect(response.status).toBe(200);
      expect(response.body).toStrictEqual(LIST);
      expect(shoppingRepository.removeTaken).toHaveBeenCalledExactlyOnceWith();
    });
  });

  describe('When PUT /api/shopping/recipes', () => {
    it('Then the ingredients of every recipe go in the list at once, each for its servings', async () => {
      expect.assertions(3);
      const peas = sampleIngredient({ name: 'Peas', quantity: 150, unit: 'g', aisle: 'shelf' });
      vi.spyOn(recipeRepository, 'find').mockImplementation(async id =>
        Promise.resolve(sampleSavedRecipe({ id, ingredients: [peas] })),
      );
      const recipes = [
        { id: 'soup', servings: 6 },
        { id: 'stew', servings: 1 },
      ];

      const response = await request(server).put('/api/shopping/recipes').send({ recipes });

      expect(response.status).toBe(200);
      expect(response.body).toStrictEqual(LIST);
      expect(shoppingRepository.add).toHaveBeenCalledExactlyOnceWith([
        sampleNewItem({ name: 'Peas', quantity: 450, unit: 'g', recipeId: 'soup', servings: 6 }),
        sampleNewItem({ name: 'Peas', quantity: 75, unit: 'g', recipeId: 'stew', servings: 1 }),
      ]);
    });

    it('Then one recipe that does not exist is a 404, and nothing is added', async () => {
      expect.assertions(2);
      vi.spyOn(recipeRepository, 'find').mockImplementation(async id =>
        Promise.resolve(id === 'soup' ? sampleSavedRecipe({ id }) : undefined),
      );
      const recipes = ['soup', 'no-such-soup'].map(id => ({ id, servings: 2 }));

      const response = await request(server).put('/api/shopping/recipes').send({ recipes });

      expect(response.status).toBe(404);
      expect(shoppingRepository.add).not.toHaveBeenCalled();
    });

    it.each([
      ['no body', undefined],
      ['no recipes', {}],
      ['an empty list of recipes', { recipes: [] }],
      ['recipes that are not a list', { recipes: { id: 'soup', servings: 2 } }],
      ['no recipe at all', { recipes: [null] }],
      ['a recipe with no servings', { recipes: [{ id: 'soup' }] }],
      ['too many servings', { recipes: [{ id: 'soup', servings: 21 }] }],
      ['a field that does not exist', { recipes: [{ id: 'soup', servings: 2, title: 'Soup' }] }],
      ['the same recipe twice', { recipes: [1, 2].map(servings => ({ id: 'soup', servings })) }],
    ])('Then %s is a 400, and nothing is added', async (_case, body) => {
      expect.assertions(2);

      const response = await request(server).put('/api/shopping/recipes').send(body);

      expect(response.status).toBe(400);
      expect(shoppingRepository.add).not.toHaveBeenCalled();
    });
  });

  describe('When PUT /api/shopping/recipes/:id', () => {
    it('Then the ingredients of the recipe go in the list, for the servings of the body', async () => {
      expect.assertions(4);
      const peas = sampleIngredient({ name: 'Peas', quantity: 150, unit: 'g', aisle: 'shelf' });
      const find = vi
        .spyOn(recipeRepository, 'find')
        .mockResolvedValue(sampleSavedRecipe({ id: 'soup', ingredients: [peas] }));

      const response = await request(server).put('/api/shopping/recipes/soup').send({ servings: 6 });

      expect(response.status).toBe(200);
      expect(response.body).toStrictEqual(LIST);
      expect(find).toHaveBeenCalledExactlyOnceWith('soup');
      expect(shoppingRepository.add).toHaveBeenCalledExactlyOnceWith([
        sampleNewItem({ name: 'Peas', quantity: 450, unit: 'g', recipeId: 'soup', servings: 6 }),
      ]);
    });

    it('Then a recipe that does not exist is a 404, and nothing is added', async () => {
      expect.assertions(3);
      vi.spyOn(recipeRepository, 'find').mockResolvedValue(undefined);

      const response = await request(server).put('/api/shopping/recipes/no-such-soup').send({ servings: 2 });

      expect(response.status).toBe(404);
      expect(response.body).toMatchObject({ code: 404, name: 'NotFoundError' });
      expect(shoppingRepository.add).not.toHaveBeenCalled();
    });

    it.each([
      ['no body', undefined],
      ['no servings', { portions: 2 }],
      ['servings that are not a number', { servings: '2' }],
      ['none', { servings: 0 }],
      ['too many', { servings: 21 }],
      ['a part of one', { servings: 1.5 }],
    ])('Then %s is a 400, and nothing is added', async (_case, body) => {
      expect.assertions(2);

      const response = await request(server).put('/api/shopping/recipes/soup').send(body);

      expect(response.status).toBe(400);
      expect(shoppingRepository.add).not.toHaveBeenCalled();
    });
  });

  describe('When DELETE /api/shopping/recipes/:id', () => {
    it('Then what is there for the recipe leaves the list', async () => {
      expect.assertions(3);

      const response = await request(server).delete('/api/shopping/recipes/soup');

      expect(response.status).toBe(200);
      expect(response.body).toStrictEqual(LIST);
      expect(shoppingRepository.removeRecipe).toHaveBeenCalledExactlyOnceWith('soup');
    });
  });
});
