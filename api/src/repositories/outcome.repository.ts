import { and, eq } from 'drizzle-orm';
import { outcomes } from '@db';
import { deps } from '@deps';
import type { Outcome } from '@models';

/** Writes how the recipes turned out; they are read with their recipe (recipe.repository.ts). */
export class OutcomeRepository {
  /**
   * Says how a recipe turned out on a day, whatever was said of that day before.
   *
   * @param recipeId - the recipe.
   * @param outcome - how it turned out, already checked by the service.
   */
  async put(recipeId: string, { day, rating, note }: Outcome): Promise<void> {
    await deps()
      .database.insert(outcomes)
      .values({ recipeId, day, rating, note })
      .onConflictDoUpdate({ target: [outcomes.recipeId, outcomes.day], set: { rating, note } });
  }

  /**
   * Forgets how a recipe turned out on a day; when nothing was said of that day, nothing changes.
   *
   * @param recipeId - the recipe.
   * @param day - the day.
   */
  async remove(recipeId: string, day: string): Promise<void> {
    await deps()
      .database.delete(outcomes)
      .where(and(eq(outcomes.recipeId, recipeId), eq(outcomes.day, day)));
  }
}

/** The instance the services use. */
export const outcomeRepository = new OutcomeRepository();
