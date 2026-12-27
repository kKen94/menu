import { Type } from 'class-transformer';
import { IsOptional, ValidateNested } from 'class-validator';
import { OutcomeDto } from './outcome.dto.ts';
import { RecipeSummaryDto } from './recipe-summary.dto.ts';

/** A dish of a planned meal: its recipe, as a list shows it. */
export class PlannedDishDto extends RecipeSummaryDto {
  /** How it turned out that day; left out until somebody says so. */
  @IsOptional()
  @ValidateNested()
  @Type(() => OutcomeDto)
  outcome?: OutcomeDto;
}
