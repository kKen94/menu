import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { PlanController } from '@api';
import { loadProblemOf, loaderOf, ratedPlanOf } from '@helpers';
import type { LoadProblem, MealChange, Recipe } from '@models';

/**
 * The weekly plan (ADR 0019): the seven days from yesterday, for Oggi, and the week that is open. Both stay here when their
 * page closes, so going back to one shows it at once, and brings it up to date behind: Claude changes the plan too.
 */
@Injectable({ providedIn: 'root' })
export class PlanService {
  private readonly api = inject(PlanController);
  private readonly daysLoader = loaderOf((from: string) => this.api.read({ from }));
  private readonly weekLoader = loaderOf((from: string) => this.api.read({ from }));

  /** The seven days from yesterday. */
  readonly days = this.daysLoader.state;
  /** The week that is open. */
  readonly week = this.weekLoader.state;

  /**
   * Asks for the seven days from one; for the same one again, it brings them up to date.
   *
   * @param from - the first of them.
   */
  openDays(from: string): void {
    this.daysLoader.ask(from);
  }

  /**
   * Asks for a week; for the same one again, it brings it up to date.
   *
   * @param monday - its first day.
   */
  openWeek(monday: string): void {
    this.weekLoader.ask(monday);
  }

  /**
   * Says what some meals are from now on.
   *
   * @param meals - the meals, each once, in any week.
   * @param monday - the first day of the week that is open: the answer has it as it is after the change.
   * @returns why it did not get through, or nothing when it did.
   */
  async change(meals: readonly MealChange[], monday: string): Promise<LoadProblem | undefined> {
    try {
      const plan = await firstValueFrom(this.api.change({ meals: [...meals] }, { from: monday }));
      this.weekLoader.take(monday, plan);
      // Oggi may have one of those meals too: it finds it as it is now.
      const from = this.days().value?.days[0]?.day;
      if (from) this.openDays(from);
      return undefined;
    } catch (error) {
      return loadProblemOf(error);
    }
  }

  /**
   * Takes how a recipe turned out, that its own change has just given back: its dishes show it at once. Days that were
   * being brought up to date are asked for again, because taking it stops that.
   *
   * @param recipe - the recipe, as it is now.
   */
  rate(recipe: Recipe): void {
    for (const { state, take, ask } of [this.daysLoader, this.weekLoader]) {
      const { value: plan, answered, loading } = state();
      const from = plan?.days[0]?.day;
      if (!from || !answered) continue;
      take(from, ratedPlanOf(plan, recipe));
      if (loading) ask(from);
    }
  }
}
