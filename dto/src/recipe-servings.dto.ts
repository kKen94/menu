import { IsInt, IsString } from 'class-validator';

/** A recipe, and how many servings of it to buy for. */
export class RecipeServingsDto {
  /** The recipe's id. */
  @IsString()
  id!: string;

  @IsInt()
  servings!: number;
}
