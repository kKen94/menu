import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, ValidateNested } from 'class-validator';
import { OutcomeDto } from './outcome.dto.ts';
import { RecipeIngredientDto } from './recipe-ingredient.dto.ts';
import { RecipeNoteDto } from './recipe-note.dto.ts';
import { RecipeProteinDto } from './recipe-protein.dto.ts';
import { RecipeSourceDto } from './recipe-source.dto.ts';
import { RecipeStepDto } from './recipe-step.dto.ts';
import { RecipeSummaryDto } from './recipe-summary.dto.ts';

/** What `GET /api/recipes/:id` answers: a whole recipe, which is what a list shows of it and everything else. */
export class RecipeDto extends RecipeSummaryDto {
  /** What the total time does not say: how much is work, how much is waiting. */
  @IsOptional()
  @IsString()
  timeNote?: string;

  /** What cooking it teaches. */
  @IsOptional()
  @IsString()
  lesson?: string;

  @IsString({ each: true })
  equipment!: string[];

  @ValidateNested({ each: true })
  @Type(() => RecipeIngredientDto)
  ingredients!: RecipeIngredientDto[];

  @ValidateNested({ each: true })
  @Type(() => RecipeStepDto)
  steps!: RecipeStepDto[];

  @ValidateNested({ each: true })
  @Type(() => RecipeNoteDto)
  notes!: RecipeNoteDto[];

  @ValidateNested({ each: true })
  @Type(() => RecipeSourceDto)
  sources!: RecipeSourceDto[];

  @ValidateNested({ each: true })
  @Type(() => RecipeProteinDto)
  proteins!: RecipeProteinDto[];

  /** About how many grams of protein one person gets, all the ingredients counted; left out when nobody knows. */
  @IsOptional()
  @IsInt()
  proteinGrams?: number;

  /** How it turned out each day it was made, the last one first (R5). */
  @ValidateNested({ each: true })
  @Type(() => OutcomeDto)
  outcomes!: OutcomeDto[];
}
