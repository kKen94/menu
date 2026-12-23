import { IsIn, IsInt, IsOptional, IsString } from 'class-validator';
import { RECIPE_VALUES } from './constants.ts';

/** One step of a recipe. */
export class RecipeStepDto {
  /** The title of the group the step belongs to, when the recipe has more than one: the broth, then the pasta. */
  @IsOptional()
  @IsString()
  section?: string;

  /** Whether the step asks to do something, or to taste and decide. */
  @IsIn(RECIPE_VALUES.STEP_KINDS)
  kind!: (typeof RECIPE_VALUES.STEP_KINDS)[number];

  @IsString()
  text!: string;

  /** The level of the hob, from 1 to 9, when the step is on the stove. */
  @IsOptional()
  @IsInt()
  heatLevel?: number;

  /** The level to move to during the step: 9 until it boils, then 7. */
  @IsOptional()
  @IsInt()
  heatLevelAfter?: number;

  /** What to watch for, which says that the step is done. */
  @IsOptional()
  @IsString()
  cue?: string;

  @IsOptional()
  @IsInt()
  durationSeconds?: number;

  /** The upper end, when the duration is a range: 8 to 10 minutes. */
  @IsOptional()
  @IsInt()
  durationMaxSeconds?: number;
}
