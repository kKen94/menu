import { sampleStep } from '../support/sample-recipe.ts';

/** The fields a new recipe has to give. */
export const NEEDED = {
  id: 'toast',
  title: 'Toast',
  searchWords: ['Bread', 'Breakfast', 'Snack', 'Quick', 'Crisp', 'Cheap', 'Warm', 'Leftovers'],
  audience: 'solo',
  servings: 1,
  totalMinutes: 5,
  ingredients: [{ name: 'Bread', aisle: 'at_home' }],
  steps: [{ text: 'Toast it.' }],
};

/** A step that tastes, which every list of steps needs. */
export const TASTE = sampleStep({ kind: 'taste', text: 'Taste it.' });

/** A row that goes when its recipe does. */
export const BELONGS_TO_A_RECIPE = { from: ['recipe_id'], to: ['recipes', 'id'], onDelete: 'cascade' };
