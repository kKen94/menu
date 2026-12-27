import { ShoppingItemDto, ShoppingListDto, ShoppingRecipeDto } from 'dto';
import type { ShoppingList } from '@models';
import { toRecipeIngredientDto } from './recipe-ingredient.mapper.ts';

/**
 * Turns the shopping list into the dto the client reads.
 *
 * @param list - the list from ShoppingService.
 * @returns the dto every route of the shopping list answers with, where a field with nothing in it is left out.
 */
export function toShoppingListDto(list: ShoppingList): ShoppingListDto {
  return Object.assign(new ShoppingListDto(), {
    items: list.items.map(item =>
      Object.assign(new ShoppingItemDto(), {
        ...toRecipeIngredientDto(item),
        id: item.id,
        status: item.status,
        recipe: item.recipe
          ? Object.assign(new ShoppingRecipeDto(), item.recipe satisfies ShoppingRecipeDto)
          : undefined,
      } satisfies ShoppingItemDto),
    ),
  } satisfies ShoppingListDto);
}
