import type { z } from 'zod';
import type { McpTool } from '@models';
import { recipeChangesSchema, recipeSummarySchema } from '@schemas';
import { recipeService } from '@services';

/** `update_recipe`: changes a saved recipe (M2). */
export class UpdateRecipeTool implements McpTool {
  readonly name = 'update_recipe';
  readonly title = 'Change a recipe';
  readonly description =
    'Changes the fields given of a saved recipe. A field left out stays as it is, null empties a field that can be ' +
    'empty, and a list, such as the steps, replaces the whole saved one. Returns the recipe as a list shows it. A ' +
    'change that breaks a rule is refused, with nothing saved. It cannot change the id, and deletes no recipe.';
  readonly inputSchema = recipeChangesSchema;
  readonly outputSchema = recipeSummarySchema;
  readonly annotations = { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false };

  /**
   * @param input - the recipe's id, and the fields to change.
   * @returns the recipe after the change, without its ingredients and steps.
   * @throws BadRequestError when there is nothing to change, or a change breaks a rule.
   * @throws NotFoundError when there is no recipe with that id.
   */
  async run({
    id,
    ...changes
  }: z.output<UpdateRecipeTool['inputSchema']>): Promise<z.output<UpdateRecipeTool['outputSchema']>> {
    return this.outputSchema.parse(await recipeService.update(id, changes));
  }
}

/** The instance the MCP server registers. */
export const updateRecipeTool = new UpdateRecipeTool();
