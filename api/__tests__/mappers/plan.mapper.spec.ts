import { OutcomeDto, PlanDto, PlannedDishDto } from 'dto';
import { describe, expect, it } from 'vitest';
import { planOf } from '@helpers';
import { toPlanDto } from '@mappers';
import { sampleOutcome } from '../support/sample-outcome.ts';
import { sampleDish, sampleMeal } from '../support/sample-plan.ts';

describe('Given seven days of the plan', () => {
  describe('When they go to the client', () => {
    it('Then each meal has its dishes as a list shows them, and one with nothing planned is left out', () => {
      expect.assertions(5);
      const dish = sampleDish({
        cuisine: 'Italia',
        proteins: [{ food: 'eggs', portions: 1 }],
        outcome: sampleOutcome({ day: '2026-12-28', rating: 'redo' }),
        lastOutcome: sampleOutcome({ day: '2026-12-30', note: null }),
      });

      const dto = toPlanDto(planOf('2026-12-28', [sampleMeal({ meal: 'dinner', servings: 2, dishes: [dish] })]));
      const { days, proteins } = JSON.parse(JSON.stringify(dto)) as PlanDto;

      expect(dto).toBeInstanceOf(PlanDto);
      expect(dto.days[0]?.dinner?.dishes[0]).toBeInstanceOf(PlannedDishDto);
      expect(dto.days[0]?.dinner?.dishes[0]?.outcome).toBeInstanceOf(OutcomeDto);
      expect(days.slice(0, 2)).toStrictEqual([
        {
          day: '2026-12-28',
          dinner: {
            servings: 2,
            dishes: [
              {
                id: 'toast',
                title: 'Toast',
                cuisine: 'Italia',
                tags: [],
                stimuli: ['hands'],
                audience: 'solo',
                servings: 1,
                totalMinutes: 5,
                lastOutcome: { day: '2026-12-30', rating: 'ok' },
                outcome: { day: '2026-12-28', rating: 'redo', note: 'Less salt' },
              },
            ],
          },
        },
        { day: '2026-12-29' },
      ]);
      expect(proteins).toContainEqual({ food: 'eggs', portions: 1, weekly: 3 });
    });
  });
});
