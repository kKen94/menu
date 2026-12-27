import type { Server } from 'node:http';
import type { RecipeFiltersDto } from 'dto';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import { createApp } from '@app';
import { CONSTANTS } from '@constants';
import { SearchRecipesTool } from '@mcp';
import type { RecipeFilters } from '@models';
import { recipeRepository } from '@repositories';
import { closeServer, listenOnLoopback } from '../support/loopback-server.ts';
import { sampleOutcome } from '../support/sample-outcome.ts';
import { sampleSavedRecipe } from '../support/sample-recipe.ts';

// Through the real Koa app, on a real port: what matters here is how the query string and the path become what the
// service asks for, and how the answer leaves. Only the repository is replaced: its own spec runs on a real Postgres.
describe('Given the routes of the recipes', () => {
  let server: Server;

  beforeAll(async () => {
    server = await listenOnLoopback(createApp());
  });

  afterAll(async () => {
    await closeServer(server);
  });

  describe('When GET /api/recipes', () => {
    beforeEach(() => {
      vi.spyOn(recipeRepository, 'search').mockResolvedValue({
        total: 1,
        recipes: [sampleSavedRecipe({ cuisine: null, outcomes: [sampleOutcome()] })],
      });
      vi.spyOn(recipeRepository, 'facets').mockResolvedValue({ cuisines: ['Italia', 'Giappone'], tags: ['Soup'] });
    });

    it('Then it answers with every recipe, as a list shows it, and with what the book can be filtered by', async () => {
      expect.assertions(4);

      const response = await request(server).get('/api/recipes');

      expect(response.status).toBe(200);
      expect(response.headers['cache-control']).toBe('no-store');
      expect(response.body).toStrictEqual({
        recipes: [
          {
            id: 'egg-and-pea-soup',
            title: 'Egg and pea soup',
            subtitle: 'One pot, and an egg that sets in the broth',
            tags: ['Soup', 'Quick'],
            track: 'tradition',
            stimuli: ['hands', 'palate'],
            audience: 'for_two',
            servings: 2,
            totalMinutes: 25,
            lastOutcome: { day: '2026-12-20', rating: 'ok', note: 'Less salt' },
          },
        ],
        cuisines: ['Italia', 'Giappone'],
        tags: ['Soup'],
      });
      expect(recipeRepository.search).toHaveBeenCalledExactlyOnceWith({});
    });

    it('Then each filter of the query string reaches the search with its own type', async () => {
      expect.assertions(2);

      const response = await request(server).get('/api/recipes').query({
        words: 'soup  pea',
        cuisine: 'Italia',
        tag: 'Quick',
        ingredient: 'egg',
        maxMinutes: '30',
        audience: 'for_two',
        stimulus: 'palate',
        status: 'made',
      });

      expect(response.status).toBe(200);
      expect(recipeRepository.search).toHaveBeenCalledExactlyOnceWith({
        words: 'soup  pea',
        cuisine: 'Italia',
        tag: 'Quick',
        ingredient: 'egg',
        maxMinutes: 30,
        audience: 'for_two',
        stimulus: 'palate',
        status: 'made',
      });
    });

    // The api reads the value of a query string by the type the dto's field has at run time: see RecipeFiltersDto.
    it.each([
      ...CONSTANTS.RECIPE.AUDIENCES.map(value => ['audience', value]),
      ...CONSTANTS.RECIPE.STIMULI.map(value => ['stimulus', value]),
      ...CONSTANTS.RECIPE.STATUSES.map(value => ['status', value]),
    ])('Then %s=%s is taken as it is written', async (filter, value) => {
      expect.assertions(2);
      expectTypeOf<RecipeFiltersDto>().toEqualTypeOf<Omit<RecipeFilters, 'limit'>>();

      const response = await request(server)
        .get('/api/recipes')
        .query({ [filter]: value });

      expect(response.status).toBe(200);
      expect(recipeRepository.search).toHaveBeenCalledExactlyOnceWith({ [filter]: value });
    });

    it.each([
      ['a filter that does not exist', { cuisina: 'Italia' }, 'cuisina', 'property cuisina should not exist'],
      ['a filter given twice', { tag: ['Quick', 'Soup'] }, 'tag', 'tag must be a string'],
      [
        'a value that is not one to choose from',
        { audience: 'three' },
        'audience',
        'audience must be one of the following values: solo, for_two',
      ],
    ])(
      'Then %s is a 400 that says what is wrong with it, and nothing is searched',
      async (_case, query, field, why) => {
        expect.assertions(3);

        const response = await request(server).get('/api/recipes').query(query);

        expect(response.status).toBe(400);
        expect(response.body).toMatchObject({ code: 400, errors: { validations: { [field]: [why] } } });
        expect(recipeRepository.search).not.toHaveBeenCalled();
      },
    );

    it('Then a time that is not a number is a 400 that names it', async () => {
      expect.assertions(2);

      const response = await request(server).get('/api/recipes?maxMinutes=soon');

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({ message: expect.stringMatching(/maxMinutes.+"soon".+number/) });
    });

    it.each([
      ['blank words', { words: ' ' }],
      ['a blank cuisine', { cuisine: '' }],
      ['a blank tag', { tag: '' }],
      ['a blank ingredient', { ingredient: '' }],
      ['no time at all', { maxMinutes: 0 }],
      ['a part of a minute', { maxMinutes: 12.5 }],
      ['more than three days', { maxMinutes: 4_321 }],
    ])('Then %s gets the message Claude gets from search_recipes (M3)', async (_case, filters) => {
      expect.assertions(3);

      const response = await request(server).get('/api/recipes').query(filters);
      const { message } = response.body as { message: string };

      expect(response.status).toBe(400);
      expect(message).toMatch(new RegExp(`^${Object.keys(filters)[0]} is .+: `));
      await expect(new SearchRecipesTool().run({ ...filters, limit: 20 })).rejects.toMatchObject({ message });
    });
  });

  describe('When GET /api/recipes/:id', () => {
    it('Then it answers with the whole recipe, without the fields that hold nothing', async () => {
      expect.assertions(4);
      const outcomes = [sampleOutcome({ note: null }), sampleOutcome({ day: '2026-11-08', rating: 'redo' })];
      const find = vi
        .spyOn(recipeRepository, 'find')
        .mockResolvedValue(sampleSavedRecipe({ timeNote: null, outcomes }));

      const response = await request(server).get('/api/recipes/egg-and-pea-soup');

      expect(response.status).toBe(200);
      expect(response.headers['cache-control']).toBe('no-store');
      expect(response.body).toMatchObject({
        id: 'egg-and-pea-soup',
        ingredients: [{ name: 'Egg' }, { name: 'Peas' }, { name: 'Broth' }, { name: 'Salt', amountText: 'to taste' }],
        steps: [{ section: 'The soup' }, { kind: 'taste' }],
        outcomes: [
          { day: '2026-12-20', rating: 'ok' },
          { day: '2026-11-08', rating: 'redo', note: 'Less salt' },
        ],
      });
      expect([find.mock.calls, JSON.stringify(response.body).includes('null')]).toEqual([
        [['egg-and-pea-soup']],
        false,
      ]);
    });

    it('Then an id no recipe has is a 404 that says so', async () => {
      expect.assertions(2);
      vi.spyOn(recipeRepository, 'find').mockResolvedValue(undefined);

      const response = await request(server).get('/api/recipes/nothing-here');

      expect(response.status).toBe(404);
      expect(response.body).toEqual({
        code: 404,
        name: 'NotFoundError',
        message: 'There is no recipe with the id "nothing-here"',
      });
    });
  });
});
