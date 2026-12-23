import type { RecipeSummaryDto } from 'dto';

/** What a recipe trains: the hands, the palate, the head or the imagination. */
export type Stimulus = RecipeSummaryDto['stimuli'][number];
