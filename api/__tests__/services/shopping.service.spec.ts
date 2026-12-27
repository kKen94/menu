import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotFoundError, type ShoppingItem } from '@models';
import { shoppingRepository } from '@repositories';
import { ShoppingService, recipeService } from '@services';
import { sampleIngredient, sampleSavedRecipe } from '../support/sample-recipe.ts';
import { sampleItem, sampleNewItem } from '../support/sample-shopping.ts';

// The repository is replaced here, at the service's edge: its own spec checks the queries on a real Postgres.
describe('Given the shopping service', () => {
  /** The list as the database holds it after any change. */
  const saved: ShoppingItem[] = [sampleItem({ id: 7 }), sampleItem({ id: 8, status: 'taken' })];
  const list = { items: saved, toCheck: 0, toBuy: 1, taken: 1 };

  beforeEach(() => {
    vi.spyOn(shoppingRepository, 'list').mockResolvedValue(saved);
  });

  describe('When the list is read', () => {
    it('Then it is what the database holds, with its counts', async () => {
      expect.assertions(1);

      await expect(new ShoppingService().list()).resolves.toStrictEqual(list);
    });
  });

  describe('When recipes and other things are added', () => {
    it('Then they are saved together, the recipes first, and what comes back is what the database holds', async () => {
      expect.assertions(3);
      const add = vi.spyOn(shoppingRepository, 'add').mockResolvedValue();
      const usualAisle = vi
        .spyOn(shoppingRepository, 'usualAisle')
        .mockImplementation(async name => Promise.resolve(name === 'Milk' ? 'dairy_and_eggs' : undefined));
      vi.spyOn(recipeService, 'get').mockImplementation(async id =>
        Promise.resolve(
          sampleSavedRecipe({
            id,
            ingredients: [sampleIngredient({ name: `Peas of ${id}`, quantity: 100, aisle: 'shelf' })],
          }),
        ),
      );

      await expect(
        new ShoppingService().add({
          recipes: [
            { id: 'soup', servings: 1 },
            { id: 'toast', servings: 4 },
          ],
          items: [
            { name: ' Milk ', amountText: '1 l', aisle: null, note: null },
            { name: 'Bread', amountText: null, aisle: 'produce', note: null },
          ],
        }),
      ).resolves.toStrictEqual(list);
      expect(add).toHaveBeenCalledExactlyOnceWith([
        sampleNewItem({ name: 'Peas of soup', quantity: 50, recipeId: 'soup', servings: 1 }),
        sampleNewItem({ name: 'Peas of toast', quantity: 200, recipeId: 'toast', servings: 4 }),
        sampleNewItem({ name: 'Milk', amountText: '1 l', aisle: 'dairy_and_eggs' }),
        sampleNewItem({ name: 'Bread', aisle: 'produce' }),
      ]);
      expect(usualAisle, 'only what says no place is looked for').toHaveBeenCalledExactlyOnceWith('Milk');
    });

    it('Then with nothing to add it is a 400, and nothing is saved', async () => {
      expect.assertions(2);
      const add = vi.spyOn(shoppingRepository, 'add').mockResolvedValue();

      await expect(new ShoppingService().add({ recipes: [], items: [] })).rejects.toMatchObject({
        statusCode: 400,
        message: 'There is nothing to add: give at least one recipe or one thing to buy',
      });
      expect(add).not.toHaveBeenCalled();
    });

    it('Then what breaks a rule is a 400, and nothing is saved', async () => {
      expect.assertions(2);
      const add = vi.spyOn(shoppingRepository, 'add').mockResolvedValue();

      await expect(
        new ShoppingService().add({
          recipes: [{ id: 'soup', servings: 21 }],
          items: [{ name: '', amountText: null, aisle: null, note: null }],
        }),
      ).rejects.toMatchObject({
        statusCode: 400,
        message:
          'recipes.0.servings is 21: the number of servings goes from 1 to 20, in whole numbers; ' +
          'items.0.name is blank: write it, or leave it out',
      });
      expect(add).not.toHaveBeenCalled();
    });

    it('Then a recipe that is not there is a 404, and nothing is saved, not even the rest', async () => {
      expect.assertions(2);
      const add = vi.spyOn(shoppingRepository, 'add').mockResolvedValue();
      vi.spyOn(shoppingRepository, 'usualAisle').mockResolvedValue(undefined);
      vi.spyOn(recipeService, 'get').mockImplementation(async id =>
        id === 'soup' ? Promise.resolve(sampleSavedRecipe()) : Promise.reject(new NotFoundError(`No ${id}`)),
      );

      await expect(
        new ShoppingService().add({
          recipes: [
            { id: 'soup', servings: 2 },
            { id: 'toast', servings: 2 },
          ],
          items: [{ name: 'Milk', amountText: null, aisle: null, note: null }],
        }),
      ).rejects.toMatchObject({ statusCode: 404, message: 'No toast' });
      expect(add).not.toHaveBeenCalled();
    });
  });

  describe('When some lines are said to be taken', () => {
    it('Then it is saved, and what comes back is what the database holds', async () => {
      expect.assertions(2);
      const setStatuses = vi.spyOn(shoppingRepository, 'setStatuses').mockResolvedValue();

      await expect(new ShoppingService().setStatuses([{ id: 8, status: 'taken' }])).resolves.toStrictEqual(list);
      expect(setStatuses).toHaveBeenCalledExactlyOnceWith([{ id: 8, status: 'taken' }]);
    });

    it('Then a line that comes twice is a 400, and nothing is saved', async () => {
      expect.assertions(2);
      const setStatuses = vi.spyOn(shoppingRepository, 'setStatuses').mockResolvedValue();

      await expect(
        new ShoppingService().setStatuses([
          { id: 8, status: 'taken' },
          { id: 8, status: 'to_buy' },
        ]),
      ).rejects.toMatchObject({ statusCode: 400, message: 'items.1 repeats an earlier one: each goes once' });
      expect(setStatuses).not.toHaveBeenCalled();
    });
  });

  describe('When lines are removed', () => {
    it('Then it is done, and what comes back is what the database holds', async () => {
      expect.assertions(6);
      const removeTaken = vi.spyOn(shoppingRepository, 'removeTaken').mockResolvedValue();
      const removeRecipe = vi.spyOn(shoppingRepository, 'removeRecipe').mockResolvedValue();
      const remove = vi.spyOn(shoppingRepository, 'remove').mockResolvedValue();
      const service = new ShoppingService();

      await expect(service.removeTaken()).resolves.toStrictEqual(list);
      await expect(service.removeRecipe('soup')).resolves.toStrictEqual(list);
      await expect(service.remove([1, 2])).resolves.toStrictEqual(list);
      expect(removeTaken).toHaveBeenCalledExactlyOnceWith();
      expect(removeRecipe).toHaveBeenCalledExactlyOnceWith('soup');
      expect(remove).toHaveBeenCalledExactlyOnceWith([1, 2]);
    });
  });
});
