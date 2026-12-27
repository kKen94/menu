import { Type } from 'class-transformer';
import { IsOptional, IsString, ValidateNested } from 'class-validator';
import { PlannedMealDto } from './planned-meal.dto.ts';

/** A day of the plan. A meal with nothing planned is left out. */
export class PlanDayDto {
  /** As `YYYY-MM-DD`: a day has no time and no time zone (ADR 0014). */
  @IsString()
  day!: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => PlannedMealDto)
  lunch?: PlannedMealDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => PlannedMealDto)
  dinner?: PlannedMealDto;
}
