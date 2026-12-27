import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, ValidateNested } from 'class-validator';
import { RECIPE_VALUES } from './constants.ts';
import { OutcomeDto } from './outcome.dto.ts';

/**
 * A recipe as a list shows it: enough to choose one. Here and in the whole recipe, a field with nothing in it is left
 * out, never sent as `null`.
 */
export class RecipeSummaryDto {
  /** Readable and never changed (ADR 0016), such as `cacio-e-pepe`: the recipe's page has it in its address. */
  @IsString()
  id!: string;

  @IsString()
  title!: string;

  @IsOptional()
  @IsString()
  subtitle?: string;

  @IsOptional()
  @IsString()
  cuisine?: string;

  @IsString({ each: true })
  tags!: string[];

  /** The track the recipe is a step of. */
  @IsOptional()
  @IsIn(RECIPE_VALUES.TRACKS)
  track?: (typeof RECIPE_VALUES.TRACKS)[number];

  /** What the recipe trains: the hands, the palate, the head or the imagination. */
  @IsIn(RECIPE_VALUES.STIMULI, { each: true })
  stimuli!: (typeof RECIPE_VALUES.STIMULI)[number][];

  /** Who the recipe is for. */
  @IsIn(RECIPE_VALUES.AUDIENCES)
  audience!: (typeof RECIPE_VALUES.AUDIENCES)[number];

  /** The servings the quantities are for. */
  @IsInt()
  servings!: number;

  @IsInt()
  totalMinutes!: number;

  /** How it turned out the last day it was made; left out when it never was. */
  @IsOptional()
  @ValidateNested()
  @Type(() => OutcomeDto)
  lastOutcome?: OutcomeDto;
}
