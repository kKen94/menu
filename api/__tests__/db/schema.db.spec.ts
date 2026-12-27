import { eq } from 'drizzle-orm';
import { type PgTable, getTableConfig } from 'drizzle-orm/pg-core';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  outcomes,
  plannedDishes,
  plannedMeals,
  recipeIngredients,
  recipeNotes,
  recipeProteins,
  recipeSources,
  recipeSteps,
  recipes,
  shoppingItems,
} from '@db';
import { deps, initDeps } from '@deps';
import type { Deps } from '@models';
import { outcomeRepository, recipeRepository } from '@repositories';
import { sampleOutcome } from '../support/sample-outcome.ts';
import { sampleRecipe, sampleSavedRecipe } from '../support/sample-recipe.ts';
import { type TestDatabase, createTestDatabase } from '../support/test-database.ts';

/** The tables of what there are many of for a recipe, each with the columns that tell its rows apart. */
const LISTS = [
  ['recipe_ingredients', recipeIngredients, ['recipe_id', 'position']],
  ['recipe_steps', recipeSteps, ['recipe_id', 'position']],
  ['recipe_notes', recipeNotes, ['recipe_id', 'position']],
  ['recipe_sources', recipeSources, ['recipe_id', 'position']],
  ['recipe_proteins', recipeProteins, ['recipe_id', 'food']],
  ['outcomes', outcomes, ['recipe_id', 'day']],
] as const;

/** A row that goes when its recipe does. */
const BELONGS_TO_A_RECIPE = { from: ['recipe_id'], to: ['recipes', 'id'], onDelete: 'cascade' };

/**
 * Reads what the rows of a table belong to.
 *
 * @param table - the table.
 * @returns for each foreign key its columns, the ones it points at, and what happens when that row is deleted.
 */
const belongingsOf = (table: PgTable): unknown[] =>
  getTableConfig(table).foreignKeys.map(foreignKey => {
    const { columns, foreignTable, foreignColumns } = foreignKey.reference();
    return {
      from: columns.map(column => column.name),
      to: [getTableConfig(foreignTable).name, ...foreignColumns.map(column => column.name)],
      onDelete: foreignKey.onDelete,
    };
  });

describe('Given the tables of what there are many of for a recipe', () => {
  describe('When their definition is read', () => {
    it.each(LISTS)('Then %s has one row for each place in the list, and belongs to a recipe', (name, table, key) => {
      expect.assertions(3);

      const { name: tableName, primaryKeys } = getTableConfig(table);

      expect(tableName).toBe(name);
      expect(primaryKeys.map(({ columns }) => columns.map(column => column.name))).toEqual([key]);
      expect(belongingsOf(table)).toEqual([BELONGS_TO_A_RECIPE]);
    });

    it('Then a line of the shopping list goes with its recipe too, when it is there for one', () => {
      expect.assertions(2);

      expect(belongingsOf(shoppingItems)).toEqual([BELONGS_TO_A_RECIPE]);
      expect(shoppingItems.recipeId.notNull).toBe(false);
    });

    it('Then a dish of the plan goes with its recipe, and with its meal, which is there once a day', () => {
      expect.assertions(2);

      expect(belongingsOf(plannedDishes)).toEqual([
        BELONGS_TO_A_RECIPE,
        { from: ['day', 'meal'], to: ['planned_meals', 'day', 'meal'], onDelete: 'cascade' },
      ]);
      expect(getTableConfig(plannedMeals).primaryKeys.map(({ columns }) => columns.map(({ name }) => name))).toEqual([
        ['day', 'meal'],
      ]);
    });
  });

  // On a real Postgres, which is what deletes the rows.
  describe('When a recipe is deleted', () => {
    let bound: Deps;
    let testDatabase: TestDatabase;

    beforeAll(async () => {
      bound = deps();
      testDatabase = await createTestDatabase();
    });

    beforeEach(() => {
      initDeps({ ...bound, database: testDatabase.database });
    });

    afterEach(() => {
      initDeps(bound);
    });

    afterAll(async () => {
      await testDatabase.drop();
    });

    it('Then everything it holds goes with it, and the other recipes keep theirs', async () => {
      expect.assertions(LISTS.length + 1);
      const { database } = testDatabase;
      const other = sampleRecipe({ id: 'another-soup' });
      await recipeRepository.insert(sampleRecipe());
      await recipeRepository.insert(other);
      await outcomeRepository.put('egg-and-pea-soup', sampleOutcome());
      await outcomeRepository.put(other.id, sampleOutcome());

      await database.delete(recipes).where(eq(recipes.id, 'egg-and-pea-soup'));

      for (const [, table] of LISTS) {
        await expect(database.$count(table, eq(table.recipeId, 'egg-and-pea-soup'))).resolves.toBe(0);
      }
      await expect(recipeRepository.find('another-soup')).resolves.toStrictEqual(
        sampleSavedRecipe({ ...other, outcomes: [sampleOutcome()] }),
      );
    });
  });
});
