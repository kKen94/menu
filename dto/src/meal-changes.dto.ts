import { Type } from 'class-transformer';
import { IsArray, ValidateNested } from 'class-validator';
import { MealChangeDto } from './meal-change.dto.ts';

/** What `PATCH /api/plan/meals` takes: what some meals are from now on, each once. */
export class MealChangesDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MealChangeDto)
  meals!: MealChangeDto[];
}
