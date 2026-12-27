import { RecipeIngredientDto } from 'dto';
import type { RecipeIngredient } from '@models';

/**
 * Turns an ingredient into the dto the client reads, in a recipe or in the shopping list.
 *
 * @param ingredient - the ingredient; of a line of the shopping list, only what an ingredient has is taken.
 * @returns the dto, where a field with nothing in it is left out.
 */
export function toRecipeIngredientDto(ingredient: RecipeIngredient): RecipeIngredientDto {
  return Object.assign(new RecipeIngredientDto(), {
    name: ingredient.name,
    namePlural: ingredient.namePlural ?? undefined,
    quantity: ingredient.quantity ?? undefined,
    quantityMax: ingredient.quantityMax ?? undefined,
    unit: ingredient.unit ?? undefined,
    amountText: ingredient.amountText ?? undefined,
    wholeOnly: ingredient.wholeOnly,
    aisle: ingredient.aisle,
    buyAs: ingredient.buyAs ?? undefined,
    note: ingredient.note ?? undefined,
  } satisfies RecipeIngredientDto);
}
