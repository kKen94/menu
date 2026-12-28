import type { CONSTANTS } from '@constants';
import type { Outcome } from './outcome.model.ts';

/** What a recipe trains: the hands, the palate, the head or the imagination. */
type Stimulus = (typeof CONSTANTS.RECIPE.STIMULI)[number];

/** The track a recipe is a step of. */
type Track = (typeof CONSTANTS.RECIPE.TRACKS)[number];

/** Who a recipe is for. */
type Audience = (typeof CONSTANTS.RECIPE.AUDIENCES)[number];

/** Where an ingredient comes from, so the shopping list can be split by shop. */
type Aisle = (typeof CONSTANTS.RECIPE.AISLES)[number];

/** The unit of an ingredient's quantity. */
type Unit = (typeof CONSTANTS.RECIPE.UNITS)[number];

/** What a step asks for. */
type StepKind = (typeof CONSTANTS.RECIPE.STEP_KINDS)[number];

/** Whether a recipe was ever made. */
type RecipeStatus = (typeof CONSTANTS.RECIPE.STATUSES)[number];

/** A food that counts among the week's proteins. */
type ProteinFood = (typeof CONSTANTS.RECIPE.PROTEIN_FOODS)[number];

/**
 * An ingredient, for the recipe's base servings. Its amount is a quantity with a unit, or some words (`a drizzle`), or
 * neither: then nobody wrote how much, which is not the same as `to taste`.
 */
export interface RecipeIngredient {
  name: string;
  /** The name of more than one, for an ingredient that is counted: `Uova` for `Uovo`. */
  namePlural: string | null;
  quantity: number | null;
  /** The upper end, when the quantity is a range: 80 to 100 g. */
  quantityMax: number | null;
  unit: Unit | null;
  /** The amount in words, which does not change with the servings. */
  amountText: string | null;
  /** Whether it only comes whole, as an egg does: a recalculated quantity is rounded up. */
  wholeOnly: boolean;
  aisle: Aisle;
  /** What to buy, when it is not the quantity itself: `1 pack of 1 kg`. */
  buyAs: string | null;
  note: string | null;
}

/** One step of a recipe. */
export interface RecipeStep {
  /** The title of the group the step belongs to, when a recipe has more than one: the broth, then the pasta. */
  section: string | null;
  kind: StepKind;
  text: string;
  /** The burner's level, when the step is on the stove. */
  heatLevel: number | null;
  /** The level to move to during the step: 9 until it boils, then 7. */
  heatLevelAfter: number | null;
  /** What to watch for, which says that the step is done. */
  cue: string | null;
  durationSeconds: number | null;
  /** The upper end, when the duration is a range: 8 to 10 minutes. */
  durationMaxSeconds: number | null;
}

/** Something to know about a recipe: some text, a list, or both. */
export interface RecipeNote {
  title: string | null;
  text: string | null;
  items: string[];
}

/** Where a recipe comes from. */
export interface RecipeSource {
  label: string;
  url: string | null;
}

/** How much of a protein food one person gets from a recipe, in portions of the CREA guidelines (S3). */
export interface RecipeProtein {
  food: ProteinFood;
  portions: number;
}

/** What a recipe holds besides its id. `null` and an empty list mean there is none. */
export interface RecipeContent {
  title: string;
  subtitle: string | null;
  cuisine: string | null;
  tags: string[];
  /**
   * What somebody who would be glad to find it may write in the search, and its text does not say: the family of its
   * foods, the kind of dish, how heavy it is, the moment (R4, ADR 0021). No page shows them.
   */
  searchWords: string[];
  track: Track | null;
  stimuli: Stimulus[];
  audience: Audience;
  /** The servings the quantities are for. */
  servings: number;
  totalMinutes: number;
  /** What the total does not say: how much is work, how much is waiting. */
  timeNote: string | null;
  /** What cooking it teaches. */
  lesson: string | null;
  equipment: string[];
  ingredients: RecipeIngredient[];
  steps: RecipeStep[];
  notes: RecipeNote[];
  sources: RecipeSource[];
  proteins: RecipeProtein[];
  /** About how many grams of protein one serving gives, all of its ingredients counted; `null` when nobody knows. */
  proteinGrams: number | null;
}

/** A recipe, as it is written. */
export interface Recipe extends RecipeContent {
  /** Readable, chosen when the recipe is created, and never changed (ADR 0016). */
  id: string;
}

/** What is known of a recipe besides what is written in it. */
interface RecipeHistory {
  /** How it turned out the last day it was made; `null` when it never was. */
  lastOutcome: Outcome | null;
}

/** A saved recipe: what is written in it, and how it turned out. */
export interface SavedRecipe extends Recipe, RecipeHistory {
  /** How it turned out each day it was made, the last one first (R5). */
  outcomes: Outcome[];
}

/** A recipe as a list shows it: enough to choose one, without its ingredients and steps. */
export interface RecipeSummary
  extends
    Omit<
      Recipe,
      | 'searchWords'
      | 'timeNote'
      | 'lesson'
      | 'equipment'
      | 'ingredients'
      | 'steps'
      | 'notes'
      | 'sources'
      | 'proteins'
      | 'proteinGrams'
    >,
    RecipeHistory {}

/** What a search asks for: a recipe is found when it is close to the words, and meets every filter that is there. */
export interface RecipeFilters {
  /** What the person writes in the search, in their own words: the closest recipes come first (R4). */
  words?: string;
  cuisine?: string;
  tag?: string;
  /** Part of the name of an ingredient. */
  ingredient?: string;
  maxMinutes?: number;
  audience?: Audience;
  /** Something the recipe trains. */
  stimulus?: Stimulus;
  /** Whether it was ever made. */
  status?: RecipeStatus;
  /** How many recipes to give back at most; all of them when it is left out. */
  limit?: number;
}

/** What a search finds. */
export interface RecipeSearchResult {
  /** How many recipes meet the filters, which can be more than the ones given back. */
  total: number;
  recipes: RecipeSummary[];
}

/** What the whole book can be filtered by: each value once, the most used first. */
export interface RecipeFacets {
  cuisines: string[];
  tags: string[];
}

/** What the app's list shows: the recipes that meet the filters, and what else the list can be filtered by. */
export interface RecipeList extends RecipeFacets {
  recipes: RecipeSummary[];
}
