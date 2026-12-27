import { z } from 'zod';
import type { McpTool } from '@models';
import { daySchema, outcomeSchema, recipeIdSchema, savedRecipeSchema } from '@schemas';
import { outcomeService } from '@services';

/** `record_outcome`: how a recipe turned out (M2, E1). */
export class RecordOutcomeTool implements McpTool {
  readonly name = 'record_outcome';
  readonly title = 'Record how a dish turned out';
  readonly description =
    'Records how a saved recipe turned out on a day it was made: good, ok or to do again, with a few words of the person ' +
    'who ate it. Without a day, it is today in Rome. A recipe has one outcome a day: recording the same day again takes ' +
    'the place of the one before, its note included. Returns every outcome of the recipe. Only for what somebody said ' +
    'of a dish they had, never for a guess.';
  readonly inputSchema = z
    .object({
      id: recipeIdSchema,
      rating: outcomeSchema.shape.rating,
      note: outcomeSchema.shape.note.default(null),
      day: daySchema.optional().describe('The day it was made, not one still to come; left out, today.'),
    })
    .strict();
  readonly outputSchema = savedRecipeSchema.pick({ id: true, title: true, outcomes: true });
  readonly annotations = { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false };

  /**
   * @param input - the recipe, and how it turned out.
   * @returns the recipe's name and all its outcomes.
   * @throws BadRequestError when the day is not one, or is still to come.
   * @throws NotFoundError when there is no recipe with that id.
   */
  async run({
    id,
    ...outcome
  }: z.output<RecordOutcomeTool['inputSchema']>): Promise<z.output<RecordOutcomeTool['outputSchema']>> {
    return this.outputSchema.parse(await outcomeService.record(id, outcome));
  }
}

/** The instance the MCP server registers. */
export const recordOutcomeTool = new RecordOutcomeTool();
