import { type SQL, and, arrayContains, asc, desc, eq, inArray, isNotNull, lte, sql } from 'drizzle-orm';
import {
  containsText,
  mostUsedFirst,
  mostUsedSpelling,
  outcomes,
  plainText,
  recipeIngredients,
  recipeNotes,
  recipeProteins,
  recipeSources,
  recipeSteps,
  recipes,
} from '@db';
import { deps } from '@deps';
import type {
  DatabaseTransaction,
  Recipe,
  RecipeContent,
  RecipeFacets,
  RecipeFilters,
  RecipeSearchResult,
  SavedRecipe,
} from '@models';
import { recipeWordsRepository } from './recipe-words.repository.ts';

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
   * @returns the recipe, with its lists in order and how it turned out, the last day first; `undefined` when there is
   * none with that id.
   */
  async find(id: string): Promise<SavedRecipe | undefined> {
    const recipe = await deps().database.query.recipes.findFirst({
      where: { id: { eq: id } },
      columns: { createdAt: false, updatedAt: false },
      with: {
        ingredients: { columns: { recipeId: false, position: false }, orderBy: { position: 'asc' } },
        steps: { columns: { recipeId: false, position: false }, orderBy: { position: 'asc' } },
        notes: { columns: { recipeId: false, position: false }, orderBy: { position: 'asc' } },
        sources: { columns: { recipeId: false, position: false }, orderBy: { position: 'asc' } },
        proteins: { columns: { recipeId: false }, orderBy: { food: 'asc' } },
        outcomes: { columns: { recipeId: false }, orderBy: { day: 'desc' } },
      },
    });
    return recipe && { ...recipe, lastOutcome: recipe.outcomes[0] ?? null };
  }

  /**
   * Finds the recipes that meet every filter: the closest to the words first, or the newest first without words.
   * Capitals and accents never count.
   *
   * @param filters - what to look for, already checked by the service; a filter left out lets every recipe through.
   * @returns the first recipes, up to the limit or all of them without one, and how many there are in all.
   */
  async search({ words, limit, ...filters }: RecipeFilters): Promise<RecipeSearchResult> {
    const { database } = deps();
    const among = this.#conditionOf(filters);
    const closest = words === undefined ? undefined : await recipeWordsRepository.closest(words, among);
    const condition = closest ? inArray(recipes.id, closest) : among;
    const last = database
      .select({ day: outcomes.day, rating: outcomes.rating, note: outcomes.note })
      .from(outcomes)
      .where(eq(outcomes.recipeId, recipes.id))
      .orderBy(desc(outcomes.day))
      .limit(1)
      .as('last_outcome');
    const all = database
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
        lastOutcome: { day: last.day, rating: last.rating, note: last.note },
      })
      .from(recipes)
      .leftJoinLateral(last, sql`true`)
      .where(condition)
      .orderBy(
        ...(closest ? [sql`array_position(${sql.param(closest)}::text[], ${recipes.id})`] : []),
        desc(recipes.createdAt),
        asc(recipes.id),
      )
      .$dynamic();
    const [found, total] = await Promise.all([
      limit === undefined ? all : all.limit(limit),
      database.$count(recipes, condition),
    ]);
    return { total, recipes: found };
  }

  /**
   * Lists the cuisines and the tags of the whole book. Spellings that differ only in capitals and accents are one value,
   * as they are for a search, written as most recipes write it.
   *
   * @returns each value once, the most used first, and in the order of the alphabet those used as often.
   */
  async facets(): Promise<RecipeFacets> {
    const { database } = deps();
    const tag = sql`tag`;
    const [cuisines, tags] = await Promise.all([
      database
        .select({ value: mostUsedSpelling(recipes.cuisine) })
        .from(recipes)
        .where(isNotNull(recipes.cuisine))
        .groupBy(plainText(recipes.cuisine))
        .orderBy(...mostUsedFirst(recipes.cuisine)),
      database
        .select({ value: mostUsedSpelling(tag) })
        .from(recipes)
        .crossJoinLateral(sql`unnest(${recipes.tags}) as ${tag}`)
        .groupBy(plainText(tag))
        .orderBy(...mostUsedFirst(tag)),
    ]);
    return { cuisines: cuisines.map(({ value }) => value), tags: tags.map(({ value }) => value) };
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
  #conditionOf(filters: Omit<RecipeFilters, 'words' | 'limit'>): SQL | undefined {
    const { cuisine, tag, ingredient, maxMinutes, audience, stimulus, status } = filters;
    const ingredientNames = sql`(
      select string_agg(concat_ws(' ', ${recipeIngredients.name}, ${recipeIngredients.namePlural}), ' ')
      from ${recipeIngredients} where ${recipeIngredients.recipeId} = ${recipes.id}
    )`;
    return and(
      cuisine === undefined ? undefined : eq(plainText(recipes.cuisine), plainText(cuisine)),
      tag === undefined
        ? undefined
        : sql`exists (select from unnest(${recipes.tags}) as tag where ${plainText(sql`tag`)} = ${plainText(tag)})`,
      ingredient === undefined ? undefined : containsText(ingredientNames, ingredient),
      maxMinutes === undefined ? undefined : lte(recipes.totalMinutes, maxMinutes),
      audience === undefined ? undefined : eq(recipes.audience, audience),
      stimulus === undefined ? undefined : arrayContains(recipes.stimuli, [stimulus]),
      status === undefined
        ? undefined
        : sql`${status === 'made'} = exists (select from ${outcomes} where ${outcomes.recipeId} = ${recipes.id})`,
    );
  }
}

/** The instance the services use. */
export const recipeRepository = new RecipeRepository();
