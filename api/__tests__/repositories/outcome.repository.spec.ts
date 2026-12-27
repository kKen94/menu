import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { outcomes, recipes } from '@db';
import { deps, initDeps } from '@deps';
import type { Deps, Outcome } from '@models';
import { OutcomeRepository, recipeRepository } from '@repositories';
import { sampleOutcome } from '../support/sample-outcome.ts';
import { sampleRecipe } from '../support/sample-recipe.ts';
import { type TestDatabase, createTestDatabase } from '../support/test-database.ts';

// On a real Postgres: what matters here is which rows each query touches, and which it leaves alone.
describe('Given the outcome repository', () => {
  let bound: Deps;
  let testDatabase: TestDatabase;
  const repository = new OutcomeRepository();

  beforeAll(async () => {
    bound = deps();
    testDatabase = await createTestDatabase();
  });

  beforeEach(async () => {
    initDeps({ ...bound, database: testDatabase.database });
    await testDatabase.database.delete(recipes);
    await recipeRepository.insert(sampleRecipe({ id: 'soup' }));
    await recipeRepository.insert(sampleRecipe({ id: 'stew' }));
  });

  afterEach(() => {
    initDeps(bound);
  });

  afterAll(async () => {
    await testDatabase.drop();
  });

  /**
   * @param id - a recipe.
   * @returns its outcomes, the last day first.
   */
  const outcomesOf = async (id: string): Promise<Outcome[] | undefined> => (await recipeRepository.find(id))?.outcomes;

  describe('When a day is said to have turned out', () => {
    it('Then it is kept as it was said, beside the other days and the other recipes', async () => {
      expect.assertions(2);
      const first = sampleOutcome({ day: '2026-12-20' });
      const second = sampleOutcome({ day: '2026-12-27', rating: 'good', note: null });

      await repository.put('soup', first);
      await repository.put('soup', second);
      await repository.put('stew', first);

      await expect(outcomesOf('soup')).resolves.toStrictEqual([second, first]);
      await expect(outcomesOf('stew')).resolves.toStrictEqual([first]);
    });

    it('Then saying it again corrects that day, note included, and no other', async () => {
      expect.assertions(2);
      await repository.put('soup', sampleOutcome({ day: '2026-12-20' }));
      await repository.put('soup', sampleOutcome({ day: '2026-12-27' }));
      await repository.put('stew', sampleOutcome({ day: '2026-12-27' }));

      await repository.put('soup', { day: '2026-12-27', rating: 'redo', note: null });

      await expect(outcomesOf('soup')).resolves.toStrictEqual([
        { day: '2026-12-27', rating: 'redo', note: null },
        sampleOutcome({ day: '2026-12-20' }),
      ]);
      await expect(outcomesOf('stew')).resolves.toStrictEqual([sampleOutcome({ day: '2026-12-27' })]);
    });

    it('Then the same thing said twice at once is there once', async () => {
      expect.assertions(1);

      await Promise.all(Array.from({ length: 4 }, async () => repository.put('soup', sampleOutcome())));

      await expect(testDatabase.database.$count(outcomes)).resolves.toBe(1);
    });
  });

  describe('When a day is forgotten', () => {
    it('Then only that day of that recipe goes, and one nothing was said of changes nothing', async () => {
      expect.assertions(2);
      await repository.put('soup', sampleOutcome({ day: '2026-12-20' }));
      await repository.put('soup', sampleOutcome({ day: '2026-12-27' }));
      await repository.put('stew', sampleOutcome({ day: '2026-12-27' }));

      await repository.remove('soup', '2026-12-27');
      await repository.remove('soup', '2026-12-01');

      await expect(outcomesOf('soup')).resolves.toStrictEqual([sampleOutcome({ day: '2026-12-20' })]);
      await expect(outcomesOf('stew')).resolves.toHaveLength(1);
    });
  });
});
