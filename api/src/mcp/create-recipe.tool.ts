import type { z } from 'zod';
import type { McpTool } from '@models';
import { newRecipeSchema, recipeSummarySchema } from '@schemas';
import { recipeService } from '@services';

/** `create_recipe`: saves a new recipe (M2). */
export class CreateRecipeTool implements McpTool {
  readonly name = 'create_recipe';
  readonly title = 'Save a new recipe';
  readonly description =
    'Saves a new recipe, which the app then shows, with its texts as they are, in Italian. Returns the saved recipe as a ' +
    'list shows it, with its id. A recipe that breaks a rule is refused whole, with every problem to fix. An id already ' +
    'taken is refused too: it never overwrites a recipe, which update_recipe does.';
  readonly inputSchema = newRecipeSchema;
  readonly outputSchema = recipeSummarySchema;
  readonly annotations = { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false };

  /**
   * @param recipe - the recipe.
   * @returns the saved recipe, without its ingredients and steps.
   * @throws BadRequestError when it breaks a rule.
   * @throws ConflictError when there is already a recipe with that id.
   */
  async run(recipe: z.output<CreateRecipeTool['inputSchema']>): Promise<z.output<CreateRecipeTool['outputSchema']>> {
    return this.outputSchema.parse(await recipeService.create(recipe));
  }
}

/** The instance the MCP server registers. */
export const createRecipeTool = new CreateRecipeTool();
