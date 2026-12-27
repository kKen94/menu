import { IsInt, IsString } from 'class-validator';

/** The recipe a line of the shopping list is for. */
export class ShoppingRecipeDto {
  @IsString()
  id!: string;

  @IsString()
  title!: string;

  /** The servings the quantities are for, which can be more or fewer than the recipe's own. */
  @IsInt()
  servings!: number;
}
