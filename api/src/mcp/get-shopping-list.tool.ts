import { z } from 'zod';
import { toShoppingListDto } from '@mappers';
import type { McpTool } from '@models';
import { shoppingListSchema } from '@schemas';
import { shoppingService } from '@services';

/** `get_shopping_list`: what there is to buy (P4). */
export class GetShoppingListTool implements McpTool {
  readonly name = 'get_shopping_list';
  readonly title = 'Read the shopping list';
  readonly description =
    'Reads the shopping list the app shows: what to buy, how much, where and for which recipe, and whether each line is ' +
    'to check at home, to buy or already taken. The same thing can be in more than one line, one for each recipe: the ' +
    'app adds them up. Takes no arguments and changes nothing.';
  readonly inputSchema = z.object({}).strict();
  readonly outputSchema = shoppingListSchema;
  readonly annotations = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

  /**
   * @returns the list, as the app's route answers it, without what only the app needs.
   */
  async run(): Promise<z.output<GetShoppingListTool['outputSchema']>> {
    return this.outputSchema.parse(toShoppingListDto(await shoppingService.list()));
  }
}

/** The instance the MCP server registers. */
export const getShoppingListTool = new GetShoppingListTool();
