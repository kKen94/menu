import { describe, expect, it, vi } from 'vitest';
import { recipeRepository } from '@repositories';
import { RecipeService } from '@services';
import { sampleRecipe, sampleSavedRecipe, sampleStep } from '../support/sample-recipe.ts';

// The repository is replaced here, at the service's edge: its own spec checks the queries on a real Postgres.
describe('Given the recipe service', () => {
  describe('When a recipe that follows the rules is created', () => {
    it('Then it is saved, and what comes back is what the database holds', async () => {
      expect.assertions(3);
      const recipe = sampleRecipe();
      const saved = sampleSavedRecipe({ title: 'As the database holds it' });
      const insert = vi.spyOn(recipeRepository, 'insert').mockResolvedValue(true);
      const find = vi.spyOn(recipeRepository, 'find').mockResolvedValue(saved);

      await expect(new RecipeService().create(recipe)).resolves.toBe(saved);
      expect(insert).toHaveBeenCalledExactlyOnceWith(recipe);
      expect(find).toHaveBeenCalledExactlyOnceWith('egg-and-pea-soup');
    });
  });

  describe('When a recipe that breaks the rules is created', () => {
    it('Then a 400 says every problem, the id’s first, and nothing is saved', async () => {
      expect.assertions(2);
      const insert = vi.spyOn(recipeRepository, 'insert').mockResolvedValue(true);
      const recipe = sampleRecipe({ id: 'Egg Soup', steps: [sampleStep({ heatLevel: 12 })] });

      await expect(new RecipeService().create(recipe)).rejects.toMatchObject({
        statusCode: 400,
        message: expect.stringMatching(
          /^id is not an id: .+; steps has no step of kind "taste": .+; steps\.0\.heatLevel is 12: the heat level goes from 1 to 9/,
        ),
      });
      expect(insert).not.toHaveBeenCalled();
    });
  });

  describe('When the id of a new recipe is taken', () => {
    it('Then a 409 says which, and what to do', async () => {
      expect.assertions(2);
      vi.spyOn(recipeRepository, 'insert').mockResolvedValue(false);
      const find = vi.spyOn(recipeRepository, 'find');

      await expect(new RecipeService().create(sampleRecipe())).rejects.toMatchObject({
        statusCode: 409,
        name: 'ConflictError',
        message: 'There is already a recipe with the id "egg-and-pea-soup": change that one, or use another id',
      });
      expect(find).not.toHaveBeenCalled();
    });
  });

  describe('When a recipe is changed', () => {
    it('Then only the changes are saved, and what comes back is what the database holds', async () => {
      expect.assertions(2);
      const saved = sampleSavedRecipe({ subtitle: null });
      const update = vi.spyOn(recipeRepository, 'update').mockResolvedValue(true);
      vi.spyOn(recipeRepository, 'find').mockResolvedValue(saved);

      await expect(new RecipeService().update('egg-and-pea-soup', { subtitle: null })).resolves.toBe(saved);
      expect(update).toHaveBeenCalledExactlyOnceWith('egg-and-pea-soup', { subtitle: null });
    });

    it('Then a change that breaks a rule is a 400, and nothing is saved', async () => {
      expect.assertions(2);
      const update = vi.spyOn(recipeRepository, 'update').mockResolvedValue(true);

      await expect(new RecipeService().update('egg-and-pea-soup', { servings: 0 })).rejects.toMatchObject({
        statusCode: 400,
        message: 'servings is 0: the number of servings goes from 1 to 20, in whole numbers',
      });
      expect(update).not.toHaveBeenCalled();
    });

    it.each([
      ['no field', {}],
      ['a field without a value', { title: undefined }],
    ])('Then a change with %s is a 400, and nothing is saved', async (_case, changes) => {
      expect.assertions(2);
      const update = vi.spyOn(recipeRepository, 'update').mockResolvedValue(true);

      await expect(new RecipeService().update('egg-and-pea-soup', changes)).rejects.toMatchObject({
        statusCode: 400,
        message: 'There is nothing to change: give at least one field besides the id',
      });
      expect(update).not.toHaveBeenCalled();
    });

    it('Then a recipe that is not there is a 404', async () => {
      expect.assertions(1);
      vi.spyOn(recipeRepository, 'update').mockResolvedValue(false);

      await expect(new RecipeService().update('no-such-soup', { servings: 4 })).rejects.toMatchObject({
        statusCode: 404,
        message: 'There is no recipe with the id "no-such-soup"',
      });
    });
  });

  describe('When a recipe is read', () => {
    it('Then it comes back whole', async () => {
      expect.assertions(1);
      const saved = sampleSavedRecipe();
      vi.spyOn(recipeRepository, 'find').mockResolvedValue(saved);

      await expect(new RecipeService().get('egg-and-pea-soup')).resolves.toBe(saved);
    });

    it('Then one that is not there is a 404', async () => {
      expect.assertions(1);
      vi.spyOn(recipeRepository, 'find').mockResolvedValue(undefined);

      await expect(new RecipeService().get('no-such-soup')).rejects.toMatchObject({
        statusCode: 404,
        message: 'There is no recipe with the id "no-such-soup"',
      });
    });
  });

  describe('When the recipes are searched', () => {
    it('Then the filters reach the repository, and its answer comes back', async () => {
      expect.assertions(2);
      const answer = { total: 0, recipes: [] };
      const search = vi.spyOn(recipeRepository, 'search').mockResolvedValue(answer);

      await expect(new RecipeService().search({ words: 'soup', limit: 5 })).resolves.toBe(answer);
      expect(search).toHaveBeenCalledExactlyOnceWith({ words: 'soup', limit: 5 });
    });

    it('Then a blank filter is a 400, never a search without it', async () => {
      expect.assertions(2);
      const search = vi.spyOn(recipeRepository, 'search');

      await expect(new RecipeService().search({ tag: '', limit: 5 })).rejects.toMatchObject({
        statusCode: 400,
        message: 'tag is blank: write it, or leave it out',
      });
      expect(search).not.toHaveBeenCalled();
    });
  });

  describe('When the recipes are listed', () => {
    it('Then the ones that meet the filters come back, with what the whole book can be filtered by', async () => {
      expect.assertions(3);
      const recipes = [sampleSavedRecipe()];
      const search = vi.spyOn(recipeRepository, 'search').mockResolvedValue({ total: 1, recipes });
      const facets = vi
        .spyOn(recipeRepository, 'facets')
        .mockResolvedValue({ cuisines: ['Italia', 'Giappone'], tags: ['Soup'] });

      await expect(new RecipeService().list({ words: 'soup' })).resolves.toStrictEqual({
        recipes,
        cuisines: ['Italia', 'Giappone'],
        tags: ['Soup'],
      });
      expect(search).toHaveBeenCalledExactlyOnceWith({ words: 'soup' });
      expect(facets).toHaveBeenCalledExactlyOnceWith();
    });

    it('Then a filter that breaks a rule is a 400, as in a search', async () => {
      expect.assertions(1);
      vi.spyOn(recipeRepository, 'facets').mockResolvedValue({ cuisines: [], tags: [] });

      await expect(new RecipeService().list({ maxMinutes: 0 })).rejects.toMatchObject({
        statusCode: 400,
        message: 'maxMinutes is 0: the time in minutes goes from 1 to 4320, in whole numbers',
      });
    });
  });
});
