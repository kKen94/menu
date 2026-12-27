import { Type } from 'class-transformer';
import { IsInt, ValidateNested } from 'class-validator';
import { RecipeSummaryDto } from './recipe-summary.dto.ts';

/** What is planned for a meal. */
export class PlannedMealDto {
  /** For how many people it is, which can be more or fewer than its recipes' own servings. */
  @IsInt()
  servings!: number;

  /** Its dishes, the main one first: at least one. */
  @ValidateNested({ each: true })
  @Type(() => RecipeSummaryDto)
  dishes!: RecipeSummaryDto[];
}
