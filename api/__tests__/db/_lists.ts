import { outcomes, recipeIngredients, recipeNotes, recipeProteins, recipeSources, recipeSteps } from '@db';

/** The tables of what there are many of for a recipe, each with the columns that tell its rows apart. */
export const LISTS = [
  ['recipe_ingredients', recipeIngredients, ['recipe_id', 'position']],
  ['recipe_steps', recipeSteps, ['recipe_id', 'position']],
  ['recipe_notes', recipeNotes, ['recipe_id', 'position']],
  ['recipe_sources', recipeSources, ['recipe_id', 'position']],
  ['recipe_proteins', recipeProteins, ['recipe_id', 'food']],
  ['outcomes', outcomes, ['recipe_id', 'day']],
] as const;
