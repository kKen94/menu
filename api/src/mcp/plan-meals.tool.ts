import { z } from 'zod';
import { toPlanDto } from '@mappers';
import type { McpTool } from '@models';
import { mealChangeSchema, planSchema } from '@schemas';
import { planService } from '@services';

/** `plan_meals`: puts meals in the plan, changes them or takes them out (M2). */
export class PlanMealsTool implements McpTool {
  readonly name = 'plan_meals';
  readonly title = 'Plan meals';
  readonly description =
    'Says what some meals of the plan are from now on: the saved recipes to have, and for how many people. What was ' +
    'planned for those meals gives way, and a meal with no recipe leaves the plan; the other meals stay as they are. ' +
    'Two meals are swapped by giving each the recipes of the other. Returns the week of the first meal given, as ' +
    'get_week_plan does. It does not touch the shopping list. When something breaks a rule or a recipe does not exist, ' +
    'nothing changes.';
  readonly inputSchema = z
    .object({ meals: z.array(mealChangeSchema).describe('The meals to plan, each once.') })
    .strict();
  readonly outputSchema = planSchema;
  readonly annotations = { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false };

  /**
   * @param input - the meals.
   * @returns the week of the first one, as it is now.
   * @throws BadRequestError when there is no meal, or something breaks a rule.
   * @throws NotFoundError when there is no recipe with one of the ids.
   */
  async run({ meals }: z.output<PlanMealsTool['inputSchema']>): Promise<z.output<PlanMealsTool['outputSchema']>> {
    return this.outputSchema.parse(toPlanDto(await planService.change(meals)));
  }
}

/** The instance the MCP server registers. */
export const planMealsTool = new PlanMealsTool();
