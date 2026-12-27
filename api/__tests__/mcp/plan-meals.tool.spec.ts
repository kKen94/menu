import { describe, expect, it, vi } from 'vitest';
import { planOf } from '@helpers';
import { PlanMealsTool } from '@mcp';
import { NotFoundError } from '@models';
import { planService } from '@services';
import { sampleChange, sampleMeal } from '../support/sample-plan.ts';

// The service is replaced here, at the tool's edge: its own spec checks the rules.
describe('Given the plan_meals tool', () => {
  const meals = [sampleChange(), sampleChange({ meal: 'dinner', recipes: [] })];

  describe('When the service plans what it is given', () => {
    it('Then it returns the week the service gives back, as get_week_plan does', async () => {
      expect.assertions(2);
      const change = vi.spyOn(planService, 'change').mockResolvedValue(planOf('2026-12-28', [sampleMeal()]));

      const week = await new PlanMealsTool().run({ meals });

      expect(week.days[0]).toMatchObject({
        day: '2026-12-28',
        lunch: { servings: 1, dishes: [{ id: 'toast', title: 'Toast' }] },
      });
      expect(change).toHaveBeenCalledExactlyOnceWith(meals);
    });
  });

  describe('When there is no such recipe', () => {
    it('Then the service’s error goes on, for the MCP middleware to answer as a tool error', async () => {
      expect.assertions(1);
      const failure = new NotFoundError('There is no recipe with the id "toast"');
      vi.spyOn(planService, 'change').mockRejectedValue(failure);

      await expect(new PlanMealsTool().run({ meals })).rejects.toBe(failure);
    });
  });

  describe('When Claude reads its definition', () => {
    it('Then it says that it writes, that it can replace meals, and that a second time changes nothing', () => {
      expect.assertions(1);

      expect(new PlanMealsTool().annotations).toEqual({
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: false,
      });
    });
  });
});
