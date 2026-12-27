import { eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { recipes } from '@db';
import { deps, initDeps } from '@deps';
import type { Deps, Recipe } from '@models';
import { RecipeWordsRepository, recipeRepository } from '@repositories';
import { sampleIngredient, sampleRecipe } from '../support/sample-recipe.ts';
import { type TestDatabase, createTestDatabase } from '../support/test-database.ts';

// On a real Postgres, with words in Italian: what is checked is what its dictionary and its likeness make of them.
describe('Given the search by words', () => {
  let bound: Deps;
  let testDatabase: TestDatabase;
  const repository = new RecipeWordsRepository();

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
   * Saves some recipes, one after the other, that have only the words given.
   *
   * @param written - the words of each, by its id, which is its title too unless it has one.
   */
  async function save(written: Readonly<Record<string, Partial<Recipe>>>): Promise<void> {
    for (const [id, words] of Object.entries(written)) {
      const bare = { title: id, subtitle: null, cuisine: null, tags: [], searchWords: [], ingredients: [] };
      await recipeRepository.insert(sampleRecipe({ id, ...bare, ...words }));
    }
  }

  describe('When a recipe has a word of the question', () => {
    beforeEach(async () => {
      await save({
        soba: {
          title: 'Sōba fredda',
          subtitle: 'Pronta in un lampo',
          cuisine: 'Giappone',
          tags: ['Tradizione di fine anno'],
          searchWords: ['Cena leggera', 'Senza carne', 'Vegano'],
          ingredients: [sampleIngredient({ name: 'Cipollotto', namePlural: 'Cipollotti' })],
        },
        ragu: { title: 'Ragù 100%', subtitle: null, searchWords: ['Sugo di carne'] },
      });
    });

    it.each<[string, string, string[]]>([
      ['in the title, whatever its accents', 'soba', ['soba']],
      ['in the title, which does not have the accents of the question', 'FRÈDDA', ['soba']],
      ['in the subtitle', 'lampo', ['soba']],
      ['in the cuisine', 'giappone', ['soba']],
      ['in the tags', 'tradizione', ['soba']],
      ['in the ingredients, in the plural', 'cipollotti', ['soba']],
      ['in the search words', 'sugo', ['ragu']],
      ['in another form', 'qualcosa di leggero', ['soba']],
      ['in a form that the dictionary takes for a verb', 'vegana', ['soba']],
      ['with a typing mistake', 'cipoloto', ['soba']],
      ['of which the question has the beginning', 'cipol', ['soba']],
      ['of which it has the beginning, with another word before', 'verdure e cipol', ['soba']],
      ['that is a number', '100%', ['ragu']],
      ['after "senza" in both', 'un piatto senza carne', ['soba']],
      ['after "senza" in the recipe alone', 'carne', ['ragu']],
      ['after "senza" and another one', 'senza sugo né carne', ['soba']],
    ])('Then it is found by one %s', async (_case, words, expected) => {
      expect.assertions(1);

      await expect(repository.closest(words, undefined)).resolves.toEqual(expected);
    });

    it.each([
      ['a word it does not have', 'cioccolato'],
      ['the beginning of its word, with another word after', 'cipol qualunque'],
      ['words that say nothing alone', 'le con'],
      ['signs alone', '% \\ \' " _ -'],
      ['what the search language gives a meaning to', '!ragu & | <-> :*'],
    ])('Then it is not found by %s', async (_case, words) => {
      expect.assertions(1);

      const found = await repository.closest(words, undefined);

      expect(found.filter(id => id !== 'ragu')).toEqual([]);
    });

    it('Then only the recipes that meet the condition are looked at', async () => {
      expect.assertions(1);

      await expect(repository.closest('soba o sugo', eq(recipes.id, 'ragu'))).resolves.toEqual(['ragu']);
    });
  });

  describe('When more recipes have a word of the question', () => {
    it('Then the one that has it in its name comes before the one that has it among its search words, and the rest', async () => {
      expect.assertions(1);
      await save({
        named: { title: 'Zuppa di ceci' },
        described: { searchWords: ['Ceci'] },
        made: { ingredients: [sampleIngredient({ name: 'Ceci' })] },
      });

      await expect(repository.closest('ceci', undefined)).resolves.toEqual(['named', 'described', 'made']);
    });

    it('Then the one that has more of them comes first, and the ones with few of them are left out', async () => {
      expect.assertions(1);
      await save({
        most: { searchWords: ['Zuppa', 'Inverno', 'Legumi'] },
        some: { searchWords: ['Zuppa', 'Inverno'] },
        one: { searchWords: ['Zuppa'] },
      });

      await expect(repository.closest('una zuppa di legumi per l’inverno', undefined)).resolves.toEqual([
        'most',
        'some',
      ]);
    });

    it('Then the word that few recipes have counts more than the one that many have', async () => {
      expect.assertions(1);
      await save({
        lemon: { searchWords: ['Limone'] },
        first: { searchWords: ['Veloce'] },
        second: { searchWords: ['Veloce'] },
      });

      await expect(repository.closest('veloce al limone', undefined)).resolves.toEqual(['lemon', 'second', 'first']);
    });

    it('Then the one that has them one after the other comes first', async () => {
      expect.assertions(1);
      await save({
        together: { searchWords: ['Carne bianca'] },
        apart: { searchWords: ['Carne in salsa', 'Pentola bianca'] },
      });

      await expect(repository.closest('carne bianca', undefined)).resolves.toEqual(['together', 'apart']);
    });

    it('Then the newest comes first among those as close', async () => {
      expect.assertions(1);
      await save({ a: { searchWords: ['Mare'] }, c: { searchWords: ['Mare'] }, b: { searchWords: ['Mare'] } });

      await expect(repository.closest('mare', undefined)).resolves.toEqual(['b', 'c', 'a']);
    });
  });
});
