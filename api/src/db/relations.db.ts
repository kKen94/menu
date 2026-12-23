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
  },
}));
