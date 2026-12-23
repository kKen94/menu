import { Injectable, inject } from '@angular/core';
import { RecipeController } from '@api';
import { loaderOf } from '@helpers';
import type { RecipeFilters, RecipeSummary } from '@models';

/**
 * The recipe book: the list Ricette filters, and the recipe that is open. Both stay here when their page closes, so
 * going back to one shows it at once, and brings it up to date behind.
 *
 * Golden example of a facade: the only layer that calls the SDK, here `RecipeController`, generated from the contract,
 * and it hands the pages signals, never the SDK or an observable to subscribe to.
 */
@Injectable({ providedIn: 'root' })
export class RecipeService {
  private readonly api = inject(RecipeController);
  private readonly listLoader = loaderOf((filters: RecipeFilters) => this.api.list(filters));
  private readonly recipeLoader = loaderOf((id: string) => this.api.get(id));

  /** The recipes that meet the filters, with the cuisines and the tags of the whole book. */
  readonly list = this.listLoader.state;
  /** The recipe that is open. */
  readonly recipe = this.recipeLoader.state;

  /**
   * Asks for the recipes that meet some filters; for the same ones again, it brings the list up to date.
   *
   * @param filters - the filters; without any, every recipe.
   */
  openList(filters: RecipeFilters): void {
    this.listLoader.ask(filters);
  }

  /**
   * Asks for a whole recipe; for the same one again, it brings it up to date.
   *
   * @param id - its id.
   */
  openRecipe(id: string): void {
    this.recipeLoader.ask(id);
  }

  /**
   * What the list already knows of a recipe, for its page to show while the rest is on its way.
   *
   * @param id - the recipe's id.
   * @returns its summary, or nothing when the list on hand does not have it.
   */
  summaryOf(id: string): RecipeSummary | undefined {
    return this.list().value?.recipes.find(recipe => recipe.id === id);
  }
}
