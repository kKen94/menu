import { type SQL, and, asc, eq, lte, sql } from 'drizzle-orm';
import {
  containsText,
  plainText,
  recipeIngredients,
  recipeNotes,
  recipeProteins,
  recipeSources,
  recipeSteps,
  recipes,
} from '@db';
import { deps } from '@deps';
import type { DatabaseTransaction, Recipe, RecipeContent, RecipeFilters, RecipeSearchResult } from '@models';

/**
 * Saves and finds the recipes. A recipe is one row in `recipes` and one row for each thing in its lists: they are
 * written in one transaction, so nobody ever reads half a recipe.
 */
export class RecipeRepository {
  /**
   * Saves a new recipe.
   *
   * @param recipe - the recipe, already checked by the service.
   * @returns whether it was saved: `false`, with nothing written, when its id is taken.
   */
  async insert(recipe: Recipe): Promise<boolean> {
    const { ingredients, steps, notes, sources, proteins, ...fields } = recipe;
    return deps().database.transaction(async tx => {
      const saved = await tx.insert(recipes).values(fields).onConflictDoNothing().returning({ id: recipes.id });
      if (saved.length === 0) return false;
      await this.#writeLists(tx, recipe.id, { ingredients, steps, notes, sources, proteins });
      return true;
    });
  }

  /**
   * Changes a saved recipe.
   *
   * @param id - the recipe's id.
   * @param changes - the fields to change, already checked by the service; a list replaces the whole saved one.
   * @returns whether there is a recipe with that id.
   */
  async update(id: string, changes: Partial<RecipeContent>): Promise<boolean> {
    const { ingredients, steps, notes, sources, proteins, ...fields } = changes;
    return deps().database.transaction(async tx => {
      const saved = await tx
        .update(recipes)
        .set({ ...fields, updatedAt: sql`now()` })
        .where(eq(recipes.id, id))
        .returning({ id: recipes.id });
      if (saved.length === 0) return false;
      await this.#writeLists(tx, id, { ingredients, steps, notes, sources, proteins });
      return true;
    });
  }

  /**
   * Reads a whole recipe.
   *
   * @param id - the recipe's id.
   * @returns the recipe, with its lists in order; `undefined` when there is none with that id.
   */
  async find(id: string): Promise<Recipe | undefined> {
    return deps().database.query.recipes.findFirst({
      where: { id: { eq: id } },
      columns: { createdAt: false, updatedAt: false },
      with: {
        ingredients: { columns: { recipeId: false, position: false }, orderBy: { position: 'asc' } },
        steps: { columns: { recipeId: false, position: false }, orderBy: { position: 'asc' } },
        notes: { columns: { recipeId: false, position: false }, orderBy: { position: 'asc' } },
        sources: { columns: { recipeId: false, position: false }, orderBy: { position: 'asc' } },
        proteins: { columns: { recipeId: false }, orderBy: { food: 'asc' } },
      },
    });
  }

  /**
   * Finds the recipes that meet every filter, in the order of their titles. Capitals and accents never count.
   *
   * @param filters - what to look for, already checked by the service; a filter left out lets every recipe through.
   * @returns the first recipes, up to the limit, and how many there are in all.
   */
  async search(filters: RecipeFilters): Promise<RecipeSearchResult> {
    const { database } = deps();
    const condition = this.#conditionOf(filters);
    const [found, total] = await Promise.all([
      database
        .select({
          id: recipes.id,
          title: recipes.title,
          subtitle: recipes.subtitle,
          cuisine: recipes.cuisine,
          tags: recipes.tags,
          track: recipes.track,
          stimuli: recipes.stimuli,
          audience: recipes.audience,
          servings: recipes.servings,
          totalMinutes: recipes.totalMinutes,
        })
        .from(recipes)
        .where(condition)
        .orderBy(asc(plainText(recipes.title)), asc(recipes.id))
        .limit(filters.limit),
      database.$count(recipes, condition),
    ]);
    return { total, recipes: found };
  }

  /**
   * Replaces the lists that are there with new ones, and leaves the others as they are.
   *
   * @param tx - the transaction that writes the recipe.
   * @param recipeId - the recipe the lists belong to.
   * @param lists - the lists to write.
   */
  async #writeLists(
    tx: DatabaseTransaction,
    recipeId: string,
    lists: Partial<Pick<RecipeContent, 'ingredients' | 'steps' | 'notes' | 'sources' | 'proteins'>>,
  ): Promise<void> {
    if (lists.ingredients) {
      const rows = lists.ingredients.map((ingredient, position) => ({ ...ingredient, recipeId, position }));
      await tx.delete(recipeIngredients).where(eq(recipeIngredients.recipeId, recipeId));
      if (rows.length > 0) await tx.insert(recipeIngredients).values(rows);
    }
    if (lists.steps) {
      const rows = lists.steps.map((step, position) => ({ ...step, recipeId, position }));
      await tx.delete(recipeSteps).where(eq(recipeSteps.recipeId, recipeId));
      if (rows.length > 0) await tx.insert(recipeSteps).values(rows);
    }
    if (lists.notes) {
      const rows = lists.notes.map((note, position) => ({ ...note, recipeId, position }));
      await tx.delete(recipeNotes).where(eq(recipeNotes.recipeId, recipeId));
      if (rows.length > 0) await tx.insert(recipeNotes).values(rows);
    }
    if (lists.sources) {
      const rows = lists.sources.map((source, position) => ({ ...source, recipeId, position }));
      await tx.delete(recipeSources).where(eq(recipeSources.recipeId, recipeId));
      if (rows.length > 0) await tx.insert(recipeSources).values(rows);
    }
    if (lists.proteins) {
      const rows = lists.proteins.map(protein => ({ ...protein, recipeId }));
      await tx.delete(recipeProteins).where(eq(recipeProteins.recipeId, recipeId));
      if (rows.length > 0) await tx.insert(recipeProteins).values(rows);
    }
  }

  /**
   * Turns the filters into the condition a recipe has to meet.
   *
   * @param filters - what to look for.
   * @returns the condition; `undefined`, which every recipe meets, when there is no filter.
   */
  #conditionOf({ words, cuisine, tag, ingredient, maxMinutes, audience }: RecipeFilters): SQL | undefined {
    const ingredientNames = sql`(
      select string_agg(concat_ws(' ', ${recipeIngredients.name}, ${recipeIngredients.namePlural}), ' ')
      from ${recipeIngredients} where ${recipeIngredients.recipeId} = ${recipes.id}
    )`;
    const everyText = sql`concat_ws(
      ' ', ${recipes.title}, ${recipes.subtitle}, ${recipes.cuisine}, array_to_string(${recipes.tags}, ' '), ${ingredientNames}
    )`;
    const eachWord = words?.split(/\s+/).filter(word => word !== '') ?? [];
    return and(
      ...eachWord.map(word => containsText(everyText, word)),
      cuisine === undefined ? undefined : eq(plainText(recipes.cuisine), plainText(cuisine)),
      tag === undefined
        ? undefined
        : sql`exists (select from unnest(${recipes.tags}) as tag where ${plainText(sql`tag`)} = ${plainText(tag)})`,
      ingredient === undefined ? undefined : containsText(ingredientNames, ingredient),
      maxMinutes === undefined ? undefined : lte(recipes.totalMinutes, maxMinutes),
      audience === undefined ? undefined : eq(recipes.audience, audience),
    );
  }
}

/** The instance the services use. */
export const recipeRepository = new RecipeRepository();
