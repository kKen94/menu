import { PlanDayDto, PlanDto, PlanProteinDto } from 'dto';
import type { Plan } from '@models';
import { toPlannedMealDto } from './planned-meal.mapper.ts';

/**
 * Turns seven days of the plan into the dto the client reads.
 *
 * @param plan - the plan from PlanService.
 * @returns the dto every route of the plan answers with, where a meal with nothing planned is left out.
 */
export function toPlanDto(plan: Plan): PlanDto {
  return Object.assign(new PlanDto(), {
    days: plan.days.map(({ day, lunch, dinner }) =>
      Object.assign(new PlanDayDto(), {
        day,
        lunch: toPlannedMealDto(lunch),
        dinner: toPlannedMealDto(dinner),
      } satisfies PlanDayDto),
    ),
    proteins: plan.proteins.map(protein => Object.assign(new PlanProteinDto(), protein satisfies PlanProteinDto)),
  } satisfies PlanDto);
}
