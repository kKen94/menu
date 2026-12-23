import type { RecipeIngredientDto } from 'dto';

/** What an ingredient's quantity is counted in. */
export type Unit = NonNullable<RecipeIngredientDto['unit']>;
