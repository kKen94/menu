import type { z } from 'zod';
import type { McpTool } from '@models';
import { shoppingAdditionsSchema, shoppingCountsSchema } from '@schemas';
import { shoppingService } from '@services';

/** `add_to_shopping_list`: puts recipes and other things in the shopping list (P4). */
export class AddToShoppingListTool implements McpTool {
  readonly name = 'add_to_shopping_list';
  readonly title = 'Add to the shopping list';
  readonly description =
    'Puts in the shopping list the ingredients of saved recipes, with the quantities for the servings given, and other ' +
    'things to buy. What a recipe takes from the cupboard goes in to be checked, the rest to be bought. A recipe that ' +
    'is already in the list, or something added by itself with the same name, is replaced, and is to be bought again. ' +
    'Returns how many lines the whole list has now. When something breaks a rule or a recipe does not exist, nothing ' +
    'is added.';
  readonly inputSchema = shoppingAdditionsSchema;
  readonly outputSchema = shoppingCountsSchema;
  readonly annotations = { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false };

  /**
   * @param additions - the recipes, each with its servings, and the other things.
   * @returns how many lines the list has, by what they wait for.
   * @throws BadRequestError when there is nothing to add, or something breaks a rule.
   * @throws NotFoundError when there is no recipe with one of the ids.
   */
  async run(
    additions: z.output<AddToShoppingListTool['inputSchema']>,
  ): Promise<z.output<AddToShoppingListTool['outputSchema']>> {
    return this.outputSchema.parse(await shoppingService.add(additions));
  }
}

/** The instance the MCP server registers. */
export const addToShoppingListTool = new AddToShoppingListTool();
