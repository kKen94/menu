import { eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { recipes, shoppingItems } from '@db';
import { deps, initDeps } from '@deps';
import type { Deps, NewShoppingItem, RecipeIngredient, ShoppingItem } from '@models';
import { ShoppingRepository, recipeRepository } from '@repositories';
import { sampleIngredient, sampleRecipe } from '../support/sample-recipe.ts';
import { sampleNewItem } from '../support/sample-shopping.ts';
import { type TestDatabase, createTestDatabase } from '../support/test-database.ts';

// On a real Postgres: what matters here is which lines each query touches, and which it leaves alone.
describe('Given the shopping repository', () => {
  let bound: Deps;
  let testDatabase: TestDatabase;
  const repository = new ShoppingRepository();

  beforeAll(async () => {
    bound = deps();
    testDatabase = await createTestDatabase();
  });

  beforeEach(async () => {
    initDeps({ ...bound, database: testDatabase.database });
    await testDatabase.database.delete(shoppingItems);
    await testDatabase.database.delete(recipes);
    await recipeRepository.insert(sampleRecipe({ id: 'soup', title: 'Soup' }));
    await recipeRepository.insert(sampleRecipe({ id: 'toast', title: 'Toast' }));
  });

  afterEach(() => {
    initDeps(bound);
  });

  afterAll(async () => {
    await testDatabase.drop();
  });

  /**
   * @param recipeId - the recipe the line is for.
   * @param name - what to buy.
   * @param status - what the line waits for.
   * @returns the line to save, for two servings.
   */
  function lineOf(recipeId: string, name: string, status: ShoppingItem['status'] = 'to_buy'): NewShoppingItem {
    return sampleNewItem({ recipeId, servings: 2, name, status });
  }

  /**
   * @returns the list, each line as its recipe, its name and its status.
   */
  async function lines(): Promise<string[]> {
    return (await repository.list()).map(({ recipe, name, status }) => `${recipe?.id ?? '-'} ${name} ${status}`);
  }

  /**
   * @param name - the name of a line that is there once.
   * @returns its id.
   */
  async function idOf(name: string): Promise<number> {
    const found = (await repository.list()).filter(item => item.name === name);
    if (found.length !== 1) throw new Error(`"${name}" is there ${found.length} times`);
    return found[0]?.id ?? 0;
  }

  describe('When the list is read', () => {
    it('Then it is empty before anything is added', async () => {
      expect.assertions(1);

      await expect(repository.list()).resolves.toEqual([]);
    });

    it('Then every line comes back as it went in, in order, with the title of its recipe', async () => {
      expect.assertions(1);
      const peas: Partial<NewShoppingItem> = {
        name: 'Pea',
        namePlural: 'Peas',
        quantity: 112.5,
        quantityMax: 150,
        unit: 'g',
        wholeOnly: true,
        aisle: 'produce',
        buyAs: '1 bag',
        note: 'Fresh ones',
      };
      await repository.add([
        sampleNewItem({ name: 'Paper towels', amountText: '2 rolls' }),
        sampleNewItem({ ...peas, recipeId: 'soup', servings: 3, status: 'to_check' }),
      ]);

      await expect(repository.list()).resolves.toStrictEqual([
        {
          ...sampleIngredient({ name: 'Paper towels', amountText: '2 rolls', aisle: 'shelf' }),
          id: expect.any(Number),
          status: 'to_buy',
          recipe: null,
        },
        {
          ...sampleIngredient(peas),
          id: expect.any(Number),
          status: 'to_check',
          recipe: { id: 'soup', title: 'Soup', servings: 3 },
        },
      ]);
    });
  });

  describe('When a recipe is added again', () => {
    it('Then its lines give way to the new ones, which have ids of their own, and the others stay', async () => {
      expect.assertions(2);
      await repository.add([lineOf('soup', 'Peas'), lineOf('soup', 'Broth'), lineOf('toast', 'Bread')]);
      const before = await idOf('Peas');
      await repository.setStatuses([{ id: before, status: 'taken' }]);

      await repository.add([lineOf('soup', 'Peas')]);

      await expect(lines()).resolves.toEqual(['toast Bread to_buy', 'soup Peas to_buy']);
      expect(await idOf('Peas')).toBeGreaterThan(before);
    });

    it('Then an ingredient the recipe has twice is there twice', async () => {
      expect.assertions(1);

      await repository.add([lineOf('soup', 'Butter'), lineOf('soup', 'Butter')]);

      await expect(lines()).resolves.toEqual(['soup Butter to_buy', 'soup Butter to_buy']);
    });
  });

  describe('When something by itself is added again', () => {
    it('Then the line of the same name gives way, whatever its capitals and accents, and that of a recipe stays', async () => {
      expect.assertions(1);
      await repository.add([
        lineOf('soup', 'Caffè'),
        sampleNewItem({ name: 'Caffè' }),
        sampleNewItem({ name: 'Caffettiera' }),
      ]);

      await repository.add([sampleNewItem({ name: 'CAFFE' })]);

      await expect(lines()).resolves.toEqual(['soup Caffè to_buy', '- Caffettiera to_buy', '- CAFFE to_buy']);
    });
  });

  describe('When the same lines are added many times at once, as a double tap does', () => {
    it('Then each is there once', async () => {
      expect.assertions(1);
      const items = [lineOf('soup', 'Peas'), sampleNewItem()];

      await Promise.all(Array.from({ length: 6 }, () => repository.add(items)));

      await expect(lines()).resolves.toEqual(['soup Peas to_buy', '- Bread to_buy']);
    });
  });

  describe('When there is nothing to add', () => {
    it('Then the list stays as it is', async () => {
      expect.assertions(1);
      await repository.add([sampleNewItem()]);

      await repository.add([]);

      await expect(lines()).resolves.toEqual(['- Bread to_buy']);
    });
  });

  describe('When one of the lines cannot be saved', () => {
    it('Then none is, and the ones they were to replace stay', async () => {
      expect.assertions(2);
      await repository.add([sampleNewItem({ status: 'taken' })]);

      await expect(repository.add([sampleNewItem(), lineOf('no-such-recipe', 'Peas')])).rejects.toThrow('Failed query');

      await expect(lines()).resolves.toEqual(['- Bread taken']);
    });
  });

  describe('When some lines are said to be taken, to buy or to check', () => {
    it('Then those lines are, in their place, and the others stay as they were', async () => {
      expect.assertions(1);
      await repository.add(['A', 'B', 'C', 'D', 'E'].map(name => sampleNewItem({ name })));

      await repository.setStatuses([
        { id: await idOf('D'), status: 'taken' },
        { id: await idOf('A'), status: 'taken' },
        { id: await idOf('B'), status: 'to_check' },
        { id: await idOf('E'), status: 'to_buy' },
      ]);

      await expect(lines()).resolves.toEqual(['- A taken', '- B to_check', '- C to_buy', '- D taken', '- E to_buy']);
    });

    it('Then one that is no longer there is left out, and the rest is done', async () => {
      expect.assertions(1);
      await repository.add([sampleNewItem({ name: 'A' }), sampleNewItem({ name: 'B' })]);
      const gone = await idOf('A');
      await repository.remove([gone]);

      await repository.setStatuses([
        { id: gone, status: 'taken' },
        { id: await idOf('B'), status: 'taken' },
      ]);

      await expect(lines()).resolves.toEqual(['- B taken']);
    });

    it('Then with no line nothing changes', async () => {
      expect.assertions(1);
      await repository.add([sampleNewItem()]);

      await repository.setStatuses([]);

      await expect(lines()).resolves.toEqual(['- Bread to_buy']);
    });
  });

  describe('When what is taken is removed', () => {
    it('Then what was to check goes with the last thing to buy for its recipe, and stays while there is one', async () => {
      expect.assertions(1);
      await repository.add([
        lineOf('soup', 'Peas', 'taken'),
        lineOf('soup', 'Salt', 'to_check'),
        lineOf('toast', 'Bread', 'taken'),
        lineOf('toast', 'Butter'),
        lineOf('toast', 'Oil', 'to_check'),
        sampleNewItem({ name: 'Napkins', status: 'taken' }),
        sampleNewItem({ name: 'Sugar', status: 'to_check' }),
      ]);

      await repository.removeTaken();

      await expect(lines()).resolves.toEqual(['toast Butter to_buy', 'toast Oil to_check', '- Sugar to_check']);
    });

    it('Then with nothing left to buy nothing is left at all', async () => {
      expect.assertions(1);
      await repository.add([
        lineOf('soup', 'Peas', 'taken'),
        lineOf('soup', 'Salt', 'to_check'),
        sampleNewItem({ name: 'Sugar', status: 'to_check' }),
      ]);

      await repository.removeTaken();

      await expect(lines()).resolves.toEqual([]);
    });

    it('Then what is still to buy by itself keeps what is to check by itself, and not what is for a recipe', async () => {
      expect.assertions(1);
      await repository.add([
        lineOf('soup', 'Salt', 'to_check'),
        sampleNewItem({ name: 'Napkins' }),
        sampleNewItem({ name: 'Sugar', status: 'to_check' }),
      ]);

      await repository.removeTaken();

      await expect(lines()).resolves.toEqual(['- Napkins to_buy', '- Sugar to_check']);
    });
  });

  describe('When lines are removed', () => {
    it('Then those of a recipe go all together, taken or not, and the others stay', async () => {
      expect.assertions(1);
      await repository.add([
        lineOf('soup', 'Peas', 'taken'),
        lineOf('soup', 'Salt', 'to_check'),
        lineOf('soup', 'Eggs'),
        lineOf('toast', 'Bread'),
        sampleNewItem({ name: 'Napkins' }),
      ]);

      await repository.removeRecipe('soup');
      await repository.removeRecipe('no-such-recipe');

      await expect(lines()).resolves.toEqual(['toast Bread to_buy', '- Napkins to_buy']);
    });

    it('Then those with the ids given go, and an id that is not there changes nothing', async () => {
      expect.assertions(1);
      await repository.add(['A', 'B', 'C'].map(name => sampleNewItem({ name })));

      await repository.remove([await idOf('A'), await idOf('C'), 0]);
      await repository.remove([]);

      await expect(lines()).resolves.toEqual(['- B to_buy']);
    });
  });

  describe('When a recipe is deleted', () => {
    it('Then its lines go with it, and the others stay', async () => {
      expect.assertions(1);
      await repository.add([lineOf('soup', 'Peas'), lineOf('toast', 'Bread'), sampleNewItem({ name: 'Napkins' })]);

      await testDatabase.database.delete(recipes).where(eq(recipes.id, 'soup'));

      await expect(lines()).resolves.toEqual(['toast Bread to_buy', '- Napkins to_buy']);
    });
  });

  describe('When the recipes are asked where something is bought', () => {
    beforeEach(async () => {
      // Three say it is at home and three that nobody buys it, more than the two that say the Asian shop.
      const aisles = ['at_home', 'not_bought', 'at_home', 'not_bought', 'at_home', 'not_bought'] as const;
      const ingredients = [...aisles, 'produce', 'asian_shop', 'asian_shop'].map(aisle =>
        sampleIngredient({ name: 'Purè', namePlural: 'Purées', aisle: aisle as RecipeIngredient['aisle'] }),
      );
      for (const [index, ingredient] of [...ingredients, sampleIngredient({ name: 'Salt' })].entries()) {
        await recipeRepository.insert(sampleRecipe({ id: `recipe-${index}`, ingredients: [ingredient] }));
      }
    });

    it.each([
      ['Purè', 'asian_shop'],
      ['pure', 'asian_shop'],
      ['PUREES', 'asian_shop'],
      ['Pur', undefined],
      ['Salt', undefined],
      ['Something else', undefined],
    ])('Then for %s it is %s: where most say, home aside', async (name, aisle) => {
      expect.assertions(1);

      await expect(repository.usualAisle(name)).resolves.toBe(aisle);
    });
  });
});
