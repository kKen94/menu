import { Type } from 'class-transformer';
import { ValidateNested } from 'class-validator';
import { ShoppingItemDto } from './shopping-item.dto.ts';

/** What every route of the shopping list answers: the whole list, as it is after the request. */
export class ShoppingListDto {
  /** The lines, in the order they were added. */
  @ValidateNested({ each: true })
  @Type(() => ShoppingItemDto)
  items!: ShoppingItemDto[];
}
