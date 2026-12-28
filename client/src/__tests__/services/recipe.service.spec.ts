import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { RecipeService } from '@services';
import { RECIPE_LIST, SAMPLE_RECIPE, SAMPLE_SUMMARY } from '../mocks/recipe.mock';
import { ratedRecipe } from '../support/sample-recipe';

describe('Given the recipe service', () => {
  let http: HttpTestingController;
  let recipes: RecipeService;

  /** Lets the service follow what just happened: it does it a moment later. */
  const settle = async (): Promise<void> => {
    TestBed.tick();
    await new Promise(resolve => setTimeout(resolve));
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    recipes = TestBed.inject(RecipeService);
  });

  it('Then the list is asked for with its filters, and only those in use', async () => {
    expect.assertions(1);

    recipes.openList({ words: 'lemon & salt', maxMinutes: 30, cuisine: undefined });
    await settle();
    http.expectOne('/api/recipes?words=lemon%20%26%20salt&maxMinutes=30').flush(RECIPE_LIST);
    await settle();

    expect(recipes.list()).toEqual({ value: RECIPE_LIST, answered: true, loading: false, problem: undefined });
  });

  it('Then the recipes to choose from are asked for by words, and leave the list as it was', async () => {
    expect.assertions(3);

    recipes.openChoices('');
    await settle();
    http.expectOne('/api/recipes').flush(RECIPE_LIST);
    await settle();

    expect(recipes.choices().value).toEqual(RECIPE_LIST);

    recipes.openChoices('leeks');
    await settle();

    expect(http.expectOne('/api/recipes?words=leeks').cancelled).toBe(false);
    expect(recipes.list().value).toBeUndefined();
  });

  it('Then a recipe is asked for by its id', async () => {
    expect.assertions(1);

    recipes.openRecipe('lemon-pasta');
    await settle();
    http.expectOne('/api/recipes/lemon-pasta').flush(SAMPLE_RECIPE);
    await settle();

    expect(recipes.recipe().value).toEqual(SAMPLE_RECIPE);
  });

  it('Then a change of the recipe that is open shows at once, and one of another leaves it there', async () => {
    expect.assertions(2);
    const rated = ratedRecipe({ day: '2026-12-27', rating: 'good' });
    recipes.openRecipe('lemon-pasta');
    await settle();
    http.expectOne('/api/recipes/lemon-pasta').flush(SAMPLE_RECIPE);
    await settle();

    recipes.take({ ...rated, id: 'apple-pie' });

    expect(recipes.recipe().value).toEqual(SAMPLE_RECIPE);

    recipes.take(rated);

    expect(recipes.recipe().value).toEqual(rated);
  });

  it('Then an id written by hand cannot reach another route of the api', async () => {
    expect.assertions(1);

    recipes.openRecipe('../health');
    await settle();

    expect(http.expectOne(() => true).request.urlWithParams).toBe('/api/recipes/..%2Fhealth');
  });

  it('Then what the list knows of a recipe is on hand, once the list is', async () => {
    expect.assertions(3);

    expect(recipes.summaryOf('lemon-pasta')).toBeUndefined();

    recipes.openList({});
    await settle();
    http.expectOne('/api/recipes').flush(RECIPE_LIST);
    await settle();

    expect(recipes.summaryOf('lemon-pasta')).toEqual(SAMPLE_SUMMARY);
    expect(recipes.summaryOf('apple-pie')).toBeUndefined();
  });
});
