import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { OutcomeController } from '@api';
import { loadProblemOf } from '@helpers';
import type { LoadProblem, OutcomeSave } from '@models';
import { PlanService } from './plan.service';
import { RecipeService } from './recipe.service';

/**
 * How the recipes turned out (ADR 0020). The api answers a change with the recipe and all its outcomes: its page and the
 * plan have them at once, without asking again.
 */
@Injectable({ providedIn: 'root' })
export class OutcomeService {
  private readonly api = inject(OutcomeController);
  private readonly plans = inject(PlanService);
  private readonly recipes = inject(RecipeService);

  /**
   * Saves what is said of a recipe's day, or forgets it.
   *
   * @param recipe - the recipe's id.
   * @param save - the day, and what is said of it.
   * @returns why it did not get through, or nothing when it did.
   */
  async save(recipe: string, { day, change }: OutcomeSave): Promise<LoadProblem | undefined> {
    try {
      const rated = await firstValueFrom(change ? this.api.record(recipe, day, change) : this.api.remove(recipe, day));
      this.recipes.take(rated);
      this.plans.rate(rated);
      return undefined;
    } catch (error) {
      return loadProblemOf(error);
    }
  }
}
