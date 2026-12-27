import { IsInt } from 'class-validator';

/** What `PUT /api/shopping/recipes/:id` takes. */
export class ShoppingServingsDto {
  /** How many servings of the recipe to buy for. */
  @IsInt()
  servings!: number;
}
