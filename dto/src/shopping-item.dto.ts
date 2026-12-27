import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, ValidateNested } from 'class-validator';
import { SHOPPING_VALUES } from './constants.ts';
import { RecipeIngredientDto } from './recipe-ingredient.dto.ts';
import { ShoppingRecipeDto } from './shopping-recipe.dto.ts';

/** A line of the shopping list: an ingredient to buy, with the quantity for the servings asked (ADR 0018). */
export class ShoppingItemDto extends RecipeIngredientDto {
  /** Never given to another line: one that is added again has a new id, so a tick that arrives late misses it. */
  @IsInt()
  id!: number;

  /** What it waits for: a look at home, to be bought, or nothing once it is taken. */
  @IsIn(SHOPPING_VALUES.STATUSES)
  status!: (typeof SHOPPING_VALUES.STATUSES)[number];

  /** The recipe it is for; none for something written by itself. */
  @IsOptional()
  @ValidateNested()
  @Type(() => ShoppingRecipeDto)
  recipe?: ShoppingRecipeDto;
}
