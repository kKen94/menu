import { describe, expect, it, vi } from 'vitest';
import { planOf } from '@helpers';
import { GetWeekPlanTool } from '@mcp';
import { BadRequestError } from '@models';
import { planService } from '@services';
import { sampleOutcome } from '../support/sample-outcome.ts';
import { sampleDish, sampleMeal } from '../support/sample-plan.ts';

// The service is replaced here, at the tool's edge: its own spec checks the rules.
describe('Given the get_week_plan tool', () => {
  describe('When Claude asks for the week of a day', () => {
    it('Then it returns the seven days, each dish by its id, its name and how it turned out, and the proteins', async () => {
      expect.assertions(3);
      const dishes = [
        sampleDish({ outcome: sampleOutcome({ day: '2026-12-28' }) }),
        sampleDish({ id: 'pie', title: 'Pie' }),
      ];
      const readWeek = vi
        .spyOn(planService, 'readWeek')
        .mockResolvedValue(planOf('2026-12-28', [sampleMeal({ dishes })]));

      const week = await new GetWeekPlanTool().run({ day: '2026-12-30' });

      // As it goes on the wire, where a field with nothing in it is left out.
      expect(JSON.parse(JSON.stringify(week.days.slice(0, 2)))).toStrictEqual([
        {
          day: '2026-12-28',
          lunch: {
            servings: 1,
            dishes: [
              { id: 'toast', title: 'Toast', outcome: { rating: 'ok', note: 'Less salt' } },
              { id: 'pie', title: 'Pie' },
            ],
          },
        },
        { day: '2026-12-29' },
      ]);
      expect(week.proteins).toContainEqual({ food: 'legumes', portions: 0, weekly: 3 });
      expect(readWeek).toHaveBeenCalledExactlyOnceWith('2026-12-30');
    });
  });

  describe('When what it is given is not a day', () => {
    it('Then the service’s error goes on, for the MCP middleware to answer as a tool error', async () => {
      expect.assertions(1);
      const failure = new BadRequestError('day is not a day');
      vi.spyOn(planService, 'readWeek').mockRejectedValue(failure);

      await expect(new GetWeekPlanTool().run({ day: 'Monday' })).rejects.toBe(failure);
    });
  });

  describe('When Claude reads its definition', () => {
    it('Then it says that it only reads', () => {
      expect.assertions(1);

      expect(new GetWeekPlanTool().annotations).toEqual({
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      });
    });
  });
});
