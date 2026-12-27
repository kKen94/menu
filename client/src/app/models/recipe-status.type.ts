import type { RecipeFilters } from './recipe-filters.type';

/** Whether a recipe is still to try, or has been made. */
export type RecipeStatus = NonNullable<RecipeFilters['status']>;
