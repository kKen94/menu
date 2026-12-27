import { z } from 'zod';
import { toPlanDto } from '@mappers';
import type { McpTool } from '@models';
import { daySchema, planSchema } from '@schemas';
import { planService } from '@services';

/** `get_week_plan`: what there is to eat in a week, and its proteins (M2, S3). */
export class GetWeekPlanTool implements McpTool {
  readonly name = 'get_week_plan';
  readonly title = 'Read the week';
  readonly description =
    'Reads a week of the plan the app shows, from Monday to Sunday: for each lunch and each dinner the dishes, for how ' +
    'many people and how they turned out, once somebody said so, and the portions of each protein food the week gives one person, beside the ones the Italian CREA ' +
    'guidelines suggest. Without a day, it is the current week in Rome. Changes nothing.';
  readonly inputSchema = z
    .object({ day: daySchema.optional().describe('Any day of the week to read; left out, today.') })
    .strict();
  readonly outputSchema = planSchema;
  readonly annotations = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

  /**
   * @param input - a day of the week to read, if any.
   * @returns the week, as the app's route answers it, with only the names of the dishes.
   * @throws BadRequestError when it is not a day.
   */
  async run({ day }: z.output<GetWeekPlanTool['inputSchema']>): Promise<z.output<GetWeekPlanTool['outputSchema']>> {
    return this.outputSchema.parse(toPlanDto(await planService.readWeek(day)));
  }
}

/** The instance the MCP server registers. */
export const getWeekPlanTool = new GetWeekPlanTool();
