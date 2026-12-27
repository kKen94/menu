import { z } from 'zod';
import type { McpTool } from '@models';
import { recipeIdSchema, savedRecipeSchema } from '@schemas';
import { recipeService } from '@services';

/** `get_recipe`: one whole recipe. */
export class GetRecipeTool implements McpTool {
  readonly name = 'get_recipe';
  readonly title = 'Read a recipe';
  readonly description =
    'Reads one saved recipe, whole: its ingredients with the quantities, its steps, notes, sources and proteins, in the ' +
    'shape create_recipe takes, and how it turned out each day it was made. Takes the id, which search_recipes returns. ' +
    'Changes nothing.';
  readonly inputSchema = z.object({ id: recipeIdSchema }).strict();
  readonly outputSchema = savedRecipeSchema;
  readonly annotations = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

  /**
   * @param input - the recipe's id.
   * @returns the recipe.
   * @throws NotFoundError when there is no recipe with that id.
   */
  async run({ id }: z.output<GetRecipeTool['inputSchema']>): Promise<z.output<GetRecipeTool['outputSchema']>> {
    return this.outputSchema.parse(await recipeService.get(id));
  }
}

/** The instance the MCP server registers. */
export const getRecipeTool = new GetRecipeTool();
