import type { OutcomeRow } from './outcome-row.model';

/** What the page of a recipe says at its top, in words. */
export interface RecipeHeader {
  /** Its title. */
  title: string;
  /** What it is, in a few words. */
  subtitle?: string;
  /** The kinds of dish it is, on one line; empty when it has none. */
  tags: string;
  /** Its facts, in a few words each: where it comes from, how long it takes and what it trains. */
  facts: readonly string[];
  /** The path it is a stage of. */
  track?: string;
  /** How it turned out the last time it was made; nothing when nobody has said so yet. */
  last?: OutcomeRow;
}
