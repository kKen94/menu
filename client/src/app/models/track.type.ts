import type { RecipeSummaryDto } from 'dto';

/** The path a recipe is a stage of. */
export type Track = NonNullable<RecipeSummaryDto['track']>;
