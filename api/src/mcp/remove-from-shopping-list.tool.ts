import { z } from 'zod';
import type { McpTool } from '@models';
import { shoppingCountsSchema } from '@schemas';
import { shoppingService } from '@services';

/** `remove_from_shopping_list`: takes lines out of the shopping list (P4). */
export class RemoveFromShoppingListTool implements McpTool {
  readonly name = 'remove_from_shopping_list';
  readonly title = 'Remove from the shopping list';
  readonly description =
    'Takes lines out of the shopping list by their ids, which get_shopping_list returns; an id that is not there ' +
    'changes nothing. Returns how many lines are left. It does not touch the recipes.';
  readonly inputSchema = z.object({ ids: z.array(z.int()).describe('The ids of the lines to take out.') }).strict();
  readonly outputSchema = shoppingCountsSchema;
  readonly annotations = { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false };

  /**
   * @param input - the ids of the lines.
   * @returns how many lines are left, by what they wait for.
   */
  async run({
    ids,
  }: z.output<RemoveFromShoppingListTool['inputSchema']>): Promise<
    z.output<RemoveFromShoppingListTool['outputSchema']>
  > {
    return this.outputSchema.parse(await shoppingService.remove(ids));
  }
}

/** The instance the MCP server registers. */
export const removeFromShoppingListTool = new RemoveFromShoppingListTool();
