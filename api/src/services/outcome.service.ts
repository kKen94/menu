import { dayProblems, outcomeProblems, refuseProblems, todayInRome } from '@helpers';
import type { Outcome, SavedRecipe } from '@models';
import { outcomeRepository } from '@repositories';
import { recipeService } from './recipe.service.ts';

/**
 * How the recipes turned out (E1, ADR 0020), as the app and Claude say it. There is one outcome for each day a recipe was
 * made: saying it again for the same day corrects it.
 */
export class OutcomeService {
  /**
   * Says how a recipe turned out.
   *
   * @param recipeId - the recipe's id.
   * @param outcome - how it turned out; without a day, today.
   * @returns the recipe, with its outcomes as they are now.
   * @throws BadRequestError when something breaks a rule, such as a day still to come: then nothing changes.
   * @throws NotFoundError when there is no recipe with that id.
   */
  async record(
    recipeId: string,
    { day = todayInRome(), rating, note }: Omit<Outcome, 'day'> & { day?: string },
  ): Promise<SavedRecipe> {
    const outcome = { day, rating, note };
    refuseProblems(outcomeProblems(outcome, todayInRome()));
    await recipeService.get(recipeId);
    await outcomeRepository.put(recipeId, outcome);
    return recipeService.get(recipeId);
  }

  /**
   * Forgets how a recipe turned out on a day, for one said by mistake.
   *
   * @param recipeId - the recipe's id.
   * @param day - the day; when nothing was said of it, nothing changes.
   * @returns the recipe, with the outcomes that are left.
   * @throws BadRequestError when it is not a day.
   * @throws NotFoundError when there is no recipe with that id.
   */
  async remove(recipeId: string, day: string): Promise<SavedRecipe> {
    refuseProblems(dayProblems('day', day));
    await outcomeRepository.remove(recipeId, day);
    return recipeService.get(recipeId);
  }
}

/** The instance the controllers and the MCP tools use. */
export const outcomeService = new OutcomeService();
