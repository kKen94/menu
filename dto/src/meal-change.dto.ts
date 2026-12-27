import { IsIn, IsInt, IsOptional, IsString } from 'class-validator';
import { PLAN_VALUES } from './constants.ts';

/** What a meal is from now on, whatever it was before. */
export class MealChangeDto {
  /** Its day, as `YYYY-MM-DD`. */
  @IsString()
  day!: string;

  @IsIn(PLAN_VALUES.MEALS)
  meal!: (typeof PLAN_VALUES.MEALS)[number];

  /** For how many people it is; without it, for as many as its first recipe. */
  @IsOptional()
  @IsInt()
  servings?: number;

  /** The ids of its recipes, the main one first; with none, nothing is planned for that meal. */
  @IsString({ each: true })
  recipes!: string[];
}
