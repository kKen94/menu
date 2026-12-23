import { RecipeListDto } from 'dto';
import type { RecipeList } from '@models';
import { toRecipeSummaryDto } from './recipe-summary.mapper.ts';

/**
 * Turns the recipes a list shows, and what it can be filtered by, into the dto the client reads.
 *
 * @param list - the list from RecipeService.
 * @returns the dto `GET /api/recipes` answers with.
 */
export function toRecipeListDto(list: RecipeList): RecipeListDto {
  return Object.assign(new RecipeListDto(), {
    recipes: list.recipes.map(recipe => toRecipeSummaryDto(recipe)),
    cuisines: list.cuisines,
    tags: list.tags,
  } satisfies RecipeListDto);
}
