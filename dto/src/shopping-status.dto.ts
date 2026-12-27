import { IsIn, IsInt } from 'class-validator';
import { SHOPPING_VALUES } from './constants.ts';

/** How a line of the shopping list is now. */
export class ShoppingStatusDto {
  /** The line's id. */
  @IsInt()
  id!: number;

  @IsIn(SHOPPING_VALUES.STATUSES)
  status!: (typeof SHOPPING_VALUES.STATUSES)[number];
}
