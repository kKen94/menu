import { and, asc, count, desc, eq, getColumns, inArray, isNull, notExists, notInArray, or, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { CONSTANTS } from '@constants';
import { plainText, recipeIngredients, recipes, shoppingItems } from '@db';
import { deps } from '@deps';
import type { NewShoppingItem, ShoppingItem, ShoppingStatusChange } from '@models';

/** Reads and writes the lines of the shopping list. */
export class ShoppingRepository {
  /**
   * Reads the whole list.
   *
   * @returns the lines, in the order they were added.
   */
  async list(): Promise<ShoppingItem[]> {
    const rows = await deps()
      .database.select({ ...getColumns(shoppingItems), title: recipes.title })
      .from(shoppingItems)
      .leftJoin(recipes, eq(recipes.id, shoppingItems.recipeId))
      .orderBy(asc(shoppingItems.id));
    return rows.map(({ recipeId, title, servings, ...item }) => ({
      ...item,
      recipe: recipeId !== null && title !== null && servings !== null ? { id: recipeId, title, servings } : null,
    }));
  }

  /**
   * Adds lines, in place of the ones already there for the same recipes and, among those by themselves, of the ones with
   * the same name, whatever its capitals and accents: the same call made twice leaves each line once. One change at a
   * time writes here, so two calls at once do too.
   *
   * @param items - the lines, already checked by the service.
   */
  async add(items: readonly NewShoppingItem[]): Promise<void> {
    if (items.length === 0) return;
    const recipeIds = [...new Set(items.flatMap(({ recipeId }) => recipeId ?? []))];
    const names = items.filter(({ recipeId }) => recipeId === null).map(({ name }) => plainText(name));
    await deps().database.transaction(async tx => {
      await tx.execute(sql`lock table ${shoppingItems} in share row exclusive mode`);
      await tx
        .delete(shoppingItems)
        .where(
          or(
            inArray(shoppingItems.recipeId, recipeIds),
            and(isNull(shoppingItems.recipeId), inArray(plainText(shoppingItems.name), names)),
          ),
        );
      await tx.insert(shoppingItems).values([...items]);
    });
  }

  /**
   * Says how some lines are now. One that is no longer there is left out: it may have been taken out meanwhile.
   *
   * @param changes - the lines, each once, with its status.
   */
  async setStatuses(changes: readonly ShoppingStatusChange[]): Promise<void> {
    await deps().database.transaction(async tx => {
      for (const status of CONSTANTS.SHOPPING.STATUSES) {
        const ids = changes.filter(change => change.status === status).map(({ id }) => id);
        if (ids.length > 0) await tx.update(shoppingItems).set({ status }).where(inArray(shoppingItems.id, ids));
      }
    });
  }

  /**
   * Takes out the lines that are taken, and with the last thing to buy for a recipe what was to check at home for it.
   * What is to check for no recipe goes with the last thing to buy of the whole list.
   */
  async removeTaken(): Promise<void> {
    const left = alias(shoppingItems, 'left');
    await deps().database.transaction(async tx => {
      await tx.delete(shoppingItems).where(eq(shoppingItems.status, 'taken'));
      await tx.delete(shoppingItems).where(
        and(
          eq(shoppingItems.status, 'to_check'),
          notExists(
            tx
              .select({ id: left.id })
              .from(left)
              .where(
                and(
                  eq(left.status, 'to_buy'),
                  or(isNull(shoppingItems.recipeId), eq(left.recipeId, shoppingItems.recipeId)),
                ),
              ),
          ),
        ),
      );
    });
  }

  /**
   * Takes out everything that is there for a recipe.
   *
   * @param recipeId - the recipe's id; when nothing is there for it, nothing changes.
   */
  async removeRecipe(recipeId: string): Promise<void> {
    await deps().database.delete(shoppingItems).where(eq(shoppingItems.recipeId, recipeId));
  }

  /**
   * Takes some lines out.
   *
   * @param ids - their ids; one that is not there changes nothing.
   */
  async remove(ids: readonly number[]): Promise<void> {
    await deps()
      .database.delete(shoppingItems)
      .where(inArray(shoppingItems.id, [...ids]));
  }

  /**
   * Finds where something is bought, from the recipes that have it.
   *
   * @param name - its name, in the singular or in the plural, whatever its capitals and accents.
   * @returns the place most recipes give it, home aside; `undefined` when none has it.
   */
  async usualAisle(name: string): Promise<ShoppingItem['aisle'] | undefined> {
    const [usual] = await deps()
      .database.select({ aisle: recipeIngredients.aisle })
      .from(recipeIngredients)
      .where(
        and(
          or(
            eq(plainText(recipeIngredients.name), plainText(name)),
            eq(plainText(recipeIngredients.namePlural), plainText(name)),
          ),
          notInArray(recipeIngredients.aisle, ['at_home', 'not_bought']),
        ),
      )
      .groupBy(recipeIngredients.aisle)
      .orderBy(desc(count()), asc(recipeIngredients.aisle))
      .limit(1);
    return usual?.aisle;
  }
}

/** The instance the services use. */
export const shoppingRepository = new ShoppingRepository();
