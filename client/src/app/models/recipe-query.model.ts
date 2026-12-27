import type { Audience } from './audience.type';
import type { RecipeStatus } from './recipe-status.type';
import type { Stimulus } from './stimulus.type';

/**
 * The filters of Ricette as the page's address holds them, so going back, or opening a saved address, finds the same
 * list. The names are in Italian, like the paths; a filter that is not in use is left out.
 */
export interface RecipeQuery {
  /** The words searched for. */
  cerca?: string;
  /** The cuisine. */
  cucina?: string;
  /** The tag. */
  tipo?: string;
  /** The longest time, in minutes. */
  minuti?: string;
  /** Who the recipe is for. */
  per?: Audience;
  /** What the recipe trains. */
  allena?: Stimulus;
  /** Whether the recipe has been made. */
  stato?: RecipeStatus;
}
