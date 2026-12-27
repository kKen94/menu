import { IsIn, IsNumber, IsOptional, IsString } from 'class-validator';
import { RECIPE_VALUES } from './constants.ts';

/**
 * What `GET /api/recipes` can be asked for, in the query string: a recipe is listed when it meets every filter given.
 *
 * Only the types and the values to choose from are checked here. What a filter may hold, such as the longest time, is a
 * rule of the api's services, which hold for Claude too: whoever asks gets the same message (ADR 0003).
 *
 * The types of `audience`, `stimulus` and `status` are written out, not made of the list their decorator checks: the api
 * converts each value of a query string to the type TypeScript leaves at run time, which is `String` for these and
 * `Object` for a type made of a list, and then it would read the value as JSON and refuse it.
 */
export class RecipeFiltersDto {
  /** What to look for, in the person's own words: the closest recipes are listed, the closest first. */
  @IsOptional()
  @IsString()
  words?: string;

  /** The whole name of the cuisine. */
  @IsOptional()
  @IsString()
  cuisine?: string;

  /** One whole tag. */
  @IsOptional()
  @IsString()
  tag?: string;

  /** The name of an ingredient, or a part of it. */
  @IsOptional()
  @IsString()
  ingredient?: string;

  /** The longest total time, in minutes. */
  @IsOptional()
  @IsNumber()
  maxMinutes?: number;

  /** Who the recipe is for. */
  @IsOptional()
  @IsIn(RECIPE_VALUES.AUDIENCES)
  audience?: 'solo' | 'for_two';

  /** Something the recipe trains. */
  @IsOptional()
  @IsIn(RECIPE_VALUES.STIMULI)
  stimulus?: 'hands' | 'palate' | 'head' | 'imagination';

  /** Whether the recipe was ever made: it was, once it has an outcome. */
  @IsOptional()
  @IsIn(RECIPE_VALUES.STATUSES)
  status?: 'to_try' | 'made';
}
