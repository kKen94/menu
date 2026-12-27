import { eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { recipeIngredients, recipeNotes, recipeProteins, recipeSources, recipeSteps, recipes } from '@db';
import { deps, initDeps } from '@deps';
import type { Deps, RecipeFilters } from '@models';
import { RecipeRepository, outcomeRepository } from '@repositories';
import { sampleOutcome } from '../support/sample-outcome.ts';
import { sampleIngredient, sampleRecipe, sampleSavedRecipe, sampleStep } from '../support/sample-recipe.ts';
import { type TestDatabase, createTestDatabase } from '../support/test-database.ts';

// On a real Postgres: what matters here is what the queries do, and that a recipe comes back as it went in.
describe('Given the recipe repository', () => {
  let bound: Deps;
  let testDatabase: TestDatabase;
  const repository = new RecipeRepository();

  beforeAll(async () => {
    bound = deps();
    testDatabase = await createTestDatabase();
  });

  beforeEach(async () => {
    initDeps({ ...bound, database: testDatabase.database });
    await testDatabase.database.delete(recipes);
  });

  afterEach(() => {
    initDeps(bound);
  });

  afterAll(async () => {
    await testDatabase.drop();
  });

  /**
   * @returns how many rows each of a recipe's tables holds, in all.
   */
  async function rowCounts(): Promise<Record<string, number>> {
    const { database } = testDatabase;
    return {
      recipes: await database.$count(recipes),
      ingredients: await database.$count(recipeIngredients),
      steps: await database.$count(recipeSteps),
      notes: await database.$count(recipeNotes),
      sources: await database.$count(recipeSources),
      proteins: await database.$count(recipeProteins),
    };
  }

  describe('When a recipe is saved', () => {
    it('Then it comes back as it went in, every field and every list in order', async () => {
      expect.assertions(2);
      const recipe = sampleRecipe();

      await expect(repository.insert(recipe)).resolves.toBe(true);
      await expect(repository.find(recipe.id)).resolves.toStrictEqual(sampleSavedRecipe(recipe));
    });

    it('Then what is empty comes back empty', async () => {
      expect.assertions(1);
      const bare = sampleRecipe({
        subtitle: null,
        cuisine: null,
        tags: [],
        track: null,
        stimuli: [],
        timeNote: null,
        lesson: null,
        equipment: [],
        ingredients: [sampleIngredient()],
        steps: [sampleStep()],
        notes: [],
        sources: [],
        proteins: [],
      });

      await repository.insert(bare);

      await expect(repository.find(bare.id)).resolves.toStrictEqual(sampleSavedRecipe(bare));
    });

    it('Then a list longer than ten keeps its order', async () => {
      expect.assertions(1);
      const steps = Array.from({ length: 23 }, (_, index) => sampleStep({ text: `Step ${index}` }));

      await repository.insert(sampleRecipe({ steps }));

      await expect(repository.find('egg-and-pea-soup')).resolves.toMatchObject({ steps });
    });
  });

  describe('When the id is taken', () => {
    it('Then nothing is written, and the saved recipe stays as it is', async () => {
      expect.assertions(3);
      const first = sampleRecipe();
      await repository.insert(first);
      const before = await rowCounts();

      await expect(repository.insert(sampleRecipe({ title: 'Another soup' }))).resolves.toBe(false);

      await expect(repository.find(first.id)).resolves.toStrictEqual(sampleSavedRecipe(first));
      await expect(rowCounts()).resolves.toEqual(before);
    });
  });

  describe('When a part of the recipe cannot be saved', () => {
    it('Then nothing of it is', async () => {
      expect.assertions(2);
      const twice = sampleRecipe({
        proteins: [
          { food: 'eggs', portions: 1 },
          { food: 'eggs', portions: 1 },
        ],
      });

      await expect(repository.insert(twice)).rejects.toMatchObject({ cause: { code: '23505' } });

      await expect(rowCounts()).resolves.toEqual({
        recipes: 0,
        ingredients: 0,
        steps: 0,
        notes: 0,
        sources: 0,
        proteins: 0,
      });
    });

    it('Then a change of it leaves the saved recipe as it was', async () => {
      expect.assertions(2);
      const recipe = sampleRecipe();
      await repository.insert(recipe);

      await expect(
        repository.update(recipe.id, {
          title: 'Another soup',
          steps: [],
          proteins: [
            { food: 'fish', portions: 1 },
            { food: 'fish', portions: 1 },
          ],
        }),
      ).rejects.toMatchObject({ cause: { code: '23505' } });

      await expect(repository.find(recipe.id)).resolves.toStrictEqual(sampleSavedRecipe(recipe));
    });
  });

  describe('When a recipe is changed', () => {
    it('Then the fields left out stay, null empties one, and a list replaces the saved one', async () => {
      expect.assertions(2);
      const recipe = sampleRecipe();
      await repository.insert(recipe);
      const ingredients = [sampleIngredient({ name: 'Water', quantity: 1, unit: 'glass', aisle: 'not_bought' })];

      await expect(
        repository.update(recipe.id, { title: 'Pea soup', subtitle: null, ingredients, notes: [] }),
      ).resolves.toBe(true);

      await expect(repository.find(recipe.id)).resolves.toStrictEqual(
        sampleSavedRecipe({ ...recipe, title: 'Pea soup', subtitle: null, ingredients, notes: [] }),
      );
    });

    it('Then every list can be replaced and emptied', async () => {
      expect.assertions(2);
      const recipe = sampleRecipe();
      await repository.insert(recipe);
      const lists = {
        ingredients: [sampleIngredient({ name: 'Rice' })],
        steps: [sampleStep({ text: 'Rinse the rice.' })],
        notes: [{ title: null, text: 'Short grain.', items: [] }],
        sources: [{ label: 'Another site', url: null }],
        proteins: [{ food: 'cheese' as const, portions: 1 }],
      };

      await repository.update(recipe.id, lists);
      await expect(repository.find(recipe.id)).resolves.toStrictEqual(sampleSavedRecipe({ ...recipe, ...lists }));

      const none = { ingredients: [], steps: [], notes: [], sources: [], proteins: [] };
      await repository.update(recipe.id, none);
      await expect(repository.find(recipe.id)).resolves.toStrictEqual(sampleSavedRecipe({ ...recipe, ...none }));
    });

    it('Then the time of the change moves, and the time of the creation does not', async () => {
      expect.assertions(2);
      const recipe = sampleRecipe();
      await repository.insert(recipe);
      const times = { createdAt: recipes.createdAt, updatedAt: recipes.updatedAt };
      const [before] = await testDatabase.database.select(times).from(recipes).where(eq(recipes.id, recipe.id));

      await repository.update(recipe.id, { steps: recipe.steps });

      const [after] = await testDatabase.database.select(times).from(recipes).where(eq(recipes.id, recipe.id));
      expect(after?.createdAt).toEqual(before?.createdAt);
      expect(after?.updatedAt.getTime()).toBeGreaterThan(before?.updatedAt.getTime() ?? Infinity);
    });

    it('Then the other recipes stay as they are', async () => {
      expect.assertions(1);
      const other = sampleRecipe({ id: 'another-soup' });
      await repository.insert(sampleRecipe());
      await repository.insert(other);

      await repository.update('egg-and-pea-soup', { servings: 6, steps: [], ingredients: [] });

      await expect(repository.find('another-soup')).resolves.toStrictEqual(sampleSavedRecipe(other));
    });

    it('Then one that is not there changes nothing', async () => {
      expect.assertions(2);

      await expect(repository.update('no-such-soup', { servings: 4, notes: [] })).resolves.toBe(false);
      await expect(rowCounts()).resolves.toMatchObject({ recipes: 0, notes: 0 });
    });
  });

  describe('When a recipe that was made is read', () => {
    it('Then every outcome comes with it, the last day first, and a change of the recipe leaves them there', async () => {
      expect.assertions(1);
      const recipe = sampleRecipe();
      await repository.insert(recipe);
      await repository.insert(sampleRecipe({ id: 'another-soup' }));
      const outcomes = [
        sampleOutcome({ day: '2026-12-27', rating: 'good', note: null }),
        sampleOutcome({ day: '2026-12-20' }),
        sampleOutcome({ day: '2026-11-08', rating: 'redo', note: 'Too long on the stove' }),
      ];
      for (const index of [1, 2, 0]) await outcomeRepository.put(recipe.id, outcomes[index] ?? sampleOutcome());
      await outcomeRepository.put('another-soup', sampleOutcome({ day: '2026-12-28' }));

      await repository.update(recipe.id, { servings: 4 });

      await expect(repository.find(recipe.id)).resolves.toStrictEqual(
        sampleSavedRecipe({ ...recipe, servings: 4, outcomes }),
      );
    });
  });

  describe('When a recipe that is not there is read', () => {
    it('Then nothing comes back', async () => {
      expect.assertions(1);

      await expect(repository.find('no-such-soup')).resolves.toBeUndefined();
    });
  });

  describe('When the recipes are searched', () => {
    beforeEach(async () => {
      await repository.insert(sampleRecipe());
      await repository.insert(
        sampleRecipe({
          id: 'somen',
          title: 'Sōmen with tofu',
          subtitle: null,
          cuisine: 'Giappone',
          tags: ['Okinawa'],
          audience: 'solo',
          totalMinutes: 15,
          ingredients: [sampleIngredient({ name: 'Cipollotto', namePlural: 'Cipollotti' })],
        }),
      );
      await repository.insert(
        sampleRecipe({
          id: 'ragu',
          title: 'ragù 100%',
          subtitle: 'Low_and_slow',
          cuisine: null,
          tags: [],
          stimuli: ['imagination', 'head'],
          totalMinutes: 180,
          ingredients: [sampleIngredient({ name: 'Beef' })],
        }),
      );
      await outcomeRepository.put('somen', sampleOutcome({ day: '2026-11-08', rating: 'redo' }));
      await outcomeRepository.put('somen', sampleOutcome({ day: '2026-12-20', rating: 'good', note: null }));
      await outcomeRepository.put('ragu', sampleOutcome());
    });

    it.each<[string, Omit<RecipeFilters, 'limit'>, string[]]>([
      ['no filter: all, the newest first', {}, ['ragu', 'somen', 'egg-and-pea-soup']],
      ['a word of the title without its accent', { words: 'somen' }, ['somen']],
      ['a word with an accent the title does not have', { words: 'SÒUP' }, ['egg-and-pea-soup']],
      ['a word of the subtitle', { words: 'broth' }, ['egg-and-pea-soup']],
      ['a word of the cuisine', { words: 'giappone' }, ['somen']],
      ['a word of the tags', { words: 'okinawa' }, ['somen']],
      ['a word of the ingredients, in the plural', { words: 'cipollotti' }, ['somen']],
      ['two words, each in a different field', { words: '  tofu   okinawa ' }, ['somen']],
      ['two words, one of them nowhere', { words: 'tofu beef' }, []],
      ['a percent sign, which stands for itself', { words: '%' }, ['ragu']],
      ['an underscore, which stands for itself', { words: 'w_a' }, ['ragu']],
      ['a backslash, which stands for itself', { words: '\\' }, []],
      ['the cuisine, whatever its capitals', { cuisine: 'GIAPPONE' }, ['somen']],
      ['a part of the cuisine', { cuisine: 'Giap' }, []],
      ['a tag, whatever its capitals', { tag: 'quick' }, ['egg-and-pea-soup']],
      ['a part of a tag', { tag: 'Qui' }, []],
      ['a part of an ingredient', { ingredient: 'cipoll' }, ['somen']],
      ['an ingredient that is only in the title', { ingredient: 'tofu' }, []],
      ['the time, its limit included', { maxMinutes: 15 }, ['somen']],
      ['who it is for', { audience: 'solo' }, ['somen']],
      ['one of the things it trains', { stimulus: 'head' }, ['ragu']],
      ['made, each once however many times it was', { status: 'made' }, ['ragu', 'somen']],
      ['never made', { status: 'to_try' }, ['egg-and-pea-soup']],
      ['several filters', { audience: 'for_two', maxMinutes: 60, words: 'soup' }, ['egg-and-pea-soup']],
      ['a filter besides the one on being made', { status: 'made', audience: 'solo' }, ['somen']],
    ])('Then %s', async (_case, filters, expected) => {
      expect.assertions(2);

      const { total, recipes: found } = await repository.search({ ...filters, limit: 20 });

      expect(found.map(({ id }) => id)).toEqual(expected);
      expect(total).toBe(expected.length);
    });

    it('Then a recipe has what a list shows, with the last outcome alone, and nothing else', async () => {
      expect.assertions(1);

      const { recipes: found } = await repository.search({ words: 'okinawa', limit: 20 });

      expect(found).toStrictEqual([
        {
          id: 'somen',
          title: 'Sōmen with tofu',
          subtitle: null,
          cuisine: 'Giappone',
          tags: ['Okinawa'],
          track: 'tradition',
          stimuli: ['hands', 'palate'],
          audience: 'solo',
          servings: 2,
          totalMinutes: 15,
          lastOutcome: { day: '2026-12-20', rating: 'good', note: null },
        },
      ]);
    });

    it('Then without a limit they all come back', async () => {
      expect.assertions(1);

      await expect(repository.search({})).resolves.toMatchObject({
        total: 3,
        recipes: [{ id: 'ragu' }, { id: 'somen' }, { id: 'egg-and-pea-soup', lastOutcome: null }],
      });
    });

    it('Then the limit cuts the list, and the total counts them all', async () => {
      expect.assertions(2);

      const { total, recipes: found } = await repository.search({ limit: 2 });

      expect(found.map(({ id }) => id)).toEqual(['ragu', 'somen']);
      expect(total).toBe(3);
    });

    it('Then a recipe without ingredients is still found by its title', async () => {
      expect.assertions(1);
      await repository.update('ragu', { ingredients: [] });

      const { recipes: found } = await repository.search({ words: 'ragu', limit: 20 });

      expect(found.map(({ id }) => id)).toEqual(['ragu']);
    });
  });

  describe('When the book is asked what it can be filtered by', () => {
    it('Then each cuisine and tag comes once, the most used first, then in the order of the alphabet', async () => {
      expect.assertions(1);
      const written: [string | null, string[]][] = [
        ['Giappone', ['Zuppa', 'Caffè']],
        ['Italia', ['zuppa', 'Pasta']],
        ['italia', ['Zuppa', 'Àncora']],
        ['Italia', ['Pasta', 'caffe']],
        ['Francia', ['Caffè']],
        [null, []],
      ];
      for (const [index, [cuisine, tags]] of written.entries()) {
        await repository.insert(sampleRecipe({ id: `recipe-${index}`, cuisine, tags }));
      }

      await expect(repository.facets()).resolves.toStrictEqual({
        cuisines: ['Italia', 'Francia', 'Giappone'],
        tags: ['Caffè', 'Zuppa', 'Pasta', 'Àncora'],
      });
    });

    it('Then a book without recipes has none', async () => {
      expect.assertions(1);

      await expect(repository.facets()).resolves.toStrictEqual({ cuisines: [], tags: [] });
    });
  });
});
