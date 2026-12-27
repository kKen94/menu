import { defineRelations } from 'drizzle-orm';
import * as schema from './schema.db.ts';

/**
 * How the tables relate, for the relational queries (`database.query.recipes.findFirst({ with: { steps: true } })`).
 * Drizzle 1.0 declares every relation here, in one place (ADR 0005).
 */
export const relations = defineRelations(schema, r => ({
  recipes: {
    ingredients: r.many.recipeIngredients({ from: r.recipes.id, to: r.recipeIngredients.recipeId }),
    steps: r.many.recipeSteps({ from: r.recipes.id, to: r.recipeSteps.recipeId }),
    notes: r.many.recipeNotes({ from: r.recipes.id, to: r.recipeNotes.recipeId }),
    sources: r.many.recipeSources({ from: r.recipes.id, to: r.recipeSources.recipeId }),
    proteins: r.many.recipeProteins({ from: r.recipes.id, to: r.recipeProteins.recipeId }),
    outcomes: r.many.outcomes({ from: r.recipes.id, to: r.outcomes.recipeId }),
  },
  plannedMeals: {
    dishes: r.many.plannedDishes({
      from: [r.plannedMeals.day, r.plannedMeals.meal],
      to: [r.plannedDishes.day, r.plannedDishes.meal],
    }),
  },
  plannedDishes: {
    recipe: r.one.recipes({ from: r.plannedDishes.recipeId, to: r.recipes.id, optional: false }),
    outcome: r.one.outcomes({
      from: [r.plannedDishes.recipeId, r.plannedDishes.day],
      to: [r.outcomes.recipeId, r.outcomes.day],
    }),
  },
}));
