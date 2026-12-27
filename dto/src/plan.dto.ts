import { Type } from 'class-transformer';
import { ValidateNested } from 'class-validator';
import { PlanDayDto } from './plan-day.dto.ts';
import { PlanProteinDto } from './plan-protein.dto.ts';

/** What every route of the plan answers: seven days of it, as they are after the request (ADR 0019). */
export class PlanDto {
  /** The seven days, one after the other, also the ones with nothing planned. */
  @ValidateNested({ each: true })
  @Type(() => PlanDayDto)
  days!: PlanDayDto[];

  /** Every protein food of the guidelines, also when the seven days have none of it. */
  @ValidateNested({ each: true })
  @Type(() => PlanProteinDto)
  proteins!: PlanProteinDto[];
}
