import { Injectable, inject } from '@angular/core';
import { RecipeController } from '@api';
import { loaderOf } from '@helpers';
import type { Recipe, RecipeFilters, RecipeSummary } from '@models';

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
  private readonly choiceLoader = loaderOf((filters: RecipeFilters) => this.api.list(filters));
  private readonly recipeLoader = loaderOf((id: string) => this.api.get(id));

  /** The recipes that meet the filters, with the cuisines and the tags of the whole book. */
  readonly list = this.listLoader.state;
  /** The recipes to choose from for a meal: apart from the list, which Ricette finds as it was. */
  readonly choices = this.choiceLoader.state;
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
   * Asks for the recipes to choose from for a meal; for the same words again, it brings them up to date.
   *
   * @param words - what to look for; nothing for every recipe.
   */
  openChoices(words: string): void {
    this.choiceLoader.ask({ words: words || undefined });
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
   * Takes a recipe that a change has just given back: its page shows it at once.
   *
   * @param recipe - the recipe, as it is now.
   */
  take(recipe: Recipe): void {
    this.recipeLoader.take(recipe.id, recipe);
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
