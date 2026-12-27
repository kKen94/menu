import {
  looseShoppingItem,
  recipeShoppingItems,
  refuseProblems,
  shoppingAdditionProblems,
  shoppingListOf,
  shoppingStatusProblems,
} from '@helpers';
import { BadRequestError, type ShoppingAdditions, type ShoppingList, type ShoppingStatusChange } from '@models';
import { shoppingRepository } from '@repositories';
import { recipeService } from './recipe.service.ts';

/**
 * The shopping list (ADR 0018): the one list of what to buy, which the app and Claude write. Every change can be made
 * twice with the same result, and gives the whole list back.
 */
export class ShoppingService {
  /**
   * Reads the list.
   *
   * @returns the list, in the order its lines were added.
   */
  async list(): Promise<ShoppingList> {
    return shoppingListOf(await shoppingRepository.list());
  }

  /**
   * Puts in the list the ingredients of some recipes and some other things. What is already there for the same recipe,
   * or by itself with the same name, gives way: what is added again is to be bought again.
   *
   * @param additions - the recipes, each with the servings to buy for, and the other things.
   * @returns the list.
   * @throws BadRequestError when there is nothing to add or something breaks a rule: then nothing is added.
   * @throws NotFoundError when there is no recipe with one of the ids: then nothing is added.
   */
  async add(additions: ShoppingAdditions): Promise<ShoppingList> {
    if (additions.recipes.length === 0 && additions.items.length === 0) {
      throw new BadRequestError('There is nothing to add: give at least one recipe or one thing to buy');
    }
    refuseProblems(shoppingAdditionProblems(additions));
    const [ofRecipes, loose] = await Promise.all([
      Promise.all(
        additions.recipes.map(async ({ id, servings }) => recipeShoppingItems(await recipeService.get(id), servings)),
      ),
      Promise.all(
        additions.items.map(async item =>
          looseShoppingItem(
            item,
            item.aisle === null ? await shoppingRepository.usualAisle(item.name.trim()) : undefined,
          ),
        ),
      ),
    ]);
    await shoppingRepository.add([...ofRecipes.flat(), ...loose]);
    return this.list();
  }

  /**
   * Says how some lines are now: to check, to buy or taken.
   *
   * @param changes - the lines. One that is no longer in the list is left out: a phone without a network can say it late.
   * @returns the list.
   * @throws BadRequestError when a line comes twice.
   */
  async setStatuses(changes: readonly ShoppingStatusChange[]): Promise<ShoppingList> {
    refuseProblems(shoppingStatusProblems(changes));
    await shoppingRepository.setStatuses(changes);
    return this.list();
  }

  /**
   * Takes out what is taken, once the shopping is done, and what was only to check at home for it.
   *
   * @returns the list.
   */
  async removeTaken(): Promise<ShoppingList> {
    await shoppingRepository.removeTaken();
    return this.list();
  }

  /**
   * Takes out everything that is there for a recipe.
   *
   * @param recipeId - the recipe's id; when nothing is there for it, nothing changes.
   * @returns the list.
   */
  async removeRecipe(recipeId: string): Promise<ShoppingList> {
    await shoppingRepository.removeRecipe(recipeId);
    return this.list();
  }

  /**
   * Takes some lines out.
   *
   * @param ids - their ids; one that is not there changes nothing.
   * @returns the list.
   */
  async remove(ids: readonly number[]): Promise<ShoppingList> {
    await shoppingRepository.remove(ids);
    return this.list();
  }
}

/** The instance the controllers and the MCP tools use. */
export const shoppingService = new ShoppingService();
