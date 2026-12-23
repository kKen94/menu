import { Type } from 'class-transformer';
import { IsString, ValidateNested } from 'class-validator';
import { RecipeSummaryDto } from './recipe-summary.dto.ts';

/** What `GET /api/recipes` answers: the recipes that meet the filters, and what the whole book can be filtered by. */
export class RecipeListDto {
  /** All the recipes that meet the filters, the newest first. */
  @ValidateNested({ each: true })
  @Type(() => RecipeSummaryDto)
  recipes!: RecipeSummaryDto[];

  /** The cuisines of the whole book, whatever the filters, the most used first. */
  @IsString({ each: true })
  cuisines!: string[];

  /** The tags of the whole book, whatever the filters, the most used first. */
  @IsString({ each: true })
  tags!: string[];
}
