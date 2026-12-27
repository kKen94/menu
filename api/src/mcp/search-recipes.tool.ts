import { z } from 'zod';
import { CONSTANTS } from '@constants';
import type { McpTool } from '@models';
import { recipeSummarySchema } from '@schemas';
import { recipeService } from '@services';

/** `search_recipes`: the recipes that meet every filter, as a list shows them (R3). */
export class SearchRecipesTool implements McpTool {
  readonly name = 'search_recipes';
  readonly title = 'Search the recipes';
  readonly description =
    'Finds the saved recipes that meet every filter given: the closest to the words first, or the newest first ' +
    'without words; with no filter, all of them. Capitals and accents do not count. Returns what a list shows of each ' +
    'recipe, with how it turned out the last time, to read before suggesting a dish, and how many there are in all ' +
    'when they are more than the limit; get_recipe returns the ingredients, the steps and every outcome. Changes ' +
    'nothing.';
  readonly inputSchema = z
    .object({
      words: z
        .string()
        .optional()
        .meta({ maxLength: CONSTANTS.RECIPE.SEARCH.MAX_LENGTH })
        .describe(
          'What to look for, in Italian and in any words, such as "qualcosa di leggero col pesce". It is looked for in ' +
            'the title, the subtitle, the cuisine, the tags, the ingredients and the search words; the more of it a ' +
            'recipe has, the earlier it comes. Leave out the verbs and what the other filters already say.',
        ),
      cuisine: z.string().optional().describe('The whole name of the cuisine, such as "Giappone".'),
      tag: z.string().optional().describe('One whole tag.'),
      ingredient: z.string().optional().describe('The name of an ingredient, or a part of it.'),
      maxMinutes: z
        .int()
        .meta({ minimum: CONSTANTS.RECIPE.TOTAL_MINUTES.MIN, maximum: CONSTANTS.RECIPE.TOTAL_MINUTES.MAX })
        .optional()
        .describe('The longest total time, in minutes.'),
      audience: z.enum(CONSTANTS.RECIPE.AUDIENCES).optional().describe('Who the recipe is for.'),
      stimulus: z.enum(CONSTANTS.RECIPE.STIMULI).optional().describe('Something the recipe trains.'),
      status: z
        .enum(CONSTANTS.RECIPE.STATUSES)
        .optional()
        .describe('"made" for the recipes that have an outcome, "to_try" for the ones that have none yet.'),
      limit: z
        .int()
        .meta({ minimum: CONSTANTS.RECIPE.SEARCH_LIMIT.MIN, maximum: CONSTANTS.RECIPE.SEARCH_LIMIT.MAX })
        .default(CONSTANTS.RECIPE.SEARCH_LIMIT.DEFAULT)
        .describe('How many recipes to return at most.'),
    })
    .strict();
  readonly outputSchema = z
    .object({
      message: z.string().describe('How many recipes were found, and whether some are left out.'),
      total: z.int().describe('How many recipes meet the filters, returned or not.'),
      recipes: z.array(recipeSummarySchema).describe('The recipes.'),
    })
    .strict();
  readonly annotations = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

  /**
   * @param filters - what to look for.
   * @returns the recipes found, with a message that says when the limit left some out.
   * @throws BadRequestError when a filter breaks a rule.
   */
  async run(filters: z.output<SearchRecipesTool['inputSchema']>): Promise<z.output<SearchRecipesTool['outputSchema']>> {
    const { total, recipes } = await recipeService.search(filters);
    const leftOut =
      `. These are the first ${recipes.length}: narrow the search, ` +
      `or raise the limit up to ${CONSTANTS.RECIPE.SEARCH_LIMIT.MAX}`;
    return this.outputSchema.parse({
      message: `Recipes found: ${total}${total > recipes.length ? leftOut : ''}`,
      total,
      recipes,
    });
  }
}

/** The instance the MCP server registers. */
export const searchRecipesTool = new SearchRecipesTool();
