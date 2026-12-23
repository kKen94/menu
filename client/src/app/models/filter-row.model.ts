import type { Choice } from './choice.model';
import type { RecipeQuery } from './recipe-query.model';

/** A filter of Ricette, on a row of its own: one of its choices is on at a time. */
export interface FilterRow {
  /** Its name in the page's address. */
  param: Exclude<keyof RecipeQuery, 'cerca'>;
  /** Its name, before the choices. */
  label: string;
  /** The choices, the one that filters nothing first. */
  choices: readonly Choice[];
}
