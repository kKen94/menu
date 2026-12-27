import { recipeFilterProblems, recipeIdProblems, recipeProblems, refuseProblems } from '@helpers';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  type Recipe,
  type RecipeContent,
  type RecipeFilters,
  type RecipeList,
  type RecipeSearchResult,
  type SavedRecipe,
} from '@models';
import { recipeRepository } from '@repositories';

/**
 * The recipes: their rules, which hold whoever writes them (ADR 0003), and what happens when one is missing or already
 * there. The rules themselves are in helpers/recipe-rules.helper.ts.
 */
export class RecipeService {
  /**
   * Saves a new recipe.
   *
   * @param recipe - the recipe, with the id it will always have (ADR 0016).
   * @returns the recipe, as saved.
   * @throws BadRequestError when it breaks a rule, saying which and what to do.
   * @throws ConflictError when there is already a recipe with that id: the saved one stays as it is.
   */
  async create(recipe: Recipe): Promise<SavedRecipe> {
    refuseProblems([...recipeIdProblems(recipe.id), ...recipeProblems(recipe)]);
    if (!(await recipeRepository.insert(recipe))) {
      throw new ConflictError(
        `There is already a recipe with the id "${recipe.id}": change that one, or use another id`,
      );
    }
    return this.get(recipe.id);
  }

  /**
   * Changes a saved recipe.
   *
   * @param id - the recipe's id, which never changes.
   * @param changes - the fields to change: one left out stays as it is, `null` empties one that can be empty, and a
   * list replaces the whole saved one.
   * @returns the recipe, as saved.
   * @throws BadRequestError when there is nothing to change or a change breaks a rule.
   * @throws NotFoundError when there is no recipe with that id.
   */
  async update(id: string, changes: Partial<RecipeContent>): Promise<SavedRecipe> {
    if (Object.values(changes).every(value => value === undefined)) {
      throw new BadRequestError('There is nothing to change: give at least one field besides the id');
    }
    refuseProblems(recipeProblems(changes));
    if (!(await recipeRepository.update(id, changes))) throw this.#missing(id);
    return this.get(id);
  }

  /**
   * Reads a whole recipe.
   *
   * @param id - the recipe's id.
   * @returns the recipe.
   * @throws NotFoundError when there is no recipe with that id.
   */
  async get(id: string): Promise<SavedRecipe> {
    const recipe = await recipeRepository.find(id);
    if (!recipe) throw this.#missing(id);
    return recipe;
  }

  /**
   * Finds the recipes that meet every filter (R3).
   *
   * @param filters - what to look for, and how many recipes to give back at most.
   * @returns the recipes, the newest first, up to the limit, and how many there are in all.
   * @throws BadRequestError when a filter breaks a rule, such as one that is there but blank.
   */
  async search(filters: RecipeFilters): Promise<RecipeSearchResult> {
    refuseProblems(recipeFilterProblems(filters));
    return recipeRepository.search(filters);
  }

  /**
   * Finds what the app's list shows: the recipes that meet every filter, and what the whole book can be filtered by, so
   * the page asks once.
   *
   * @param filters - what to look for.
   * @returns the recipes, the newest first, with the cuisines and the tags of the whole book.
   * @throws BadRequestError when a filter breaks a rule, as in a search.
   */
  async list(filters: RecipeFilters): Promise<RecipeList> {
    const [{ recipes }, facets] = await Promise.all([this.search(filters), recipeRepository.facets()]);
    return { recipes, ...facets };
  }

  /**
   * @param id - an id no recipe has.
   * @returns the error to throw.
   */
  #missing(id: string): NotFoundError {
    return new NotFoundError(`There is no recipe with the id "${id}"`);
  }
}

/** The instance the controllers and the MCP tools use. */
export const recipeService = new RecipeService();
