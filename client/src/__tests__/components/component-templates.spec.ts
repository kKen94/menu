/// <reference types="vite/client" />
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { type Type, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { describe, expect, it } from 'vitest';
import { MONDAY, SAMPLE_MEAL } from '../support/sample-plan';
import { SAMPLE_RECIPE, SAMPLE_SUMMARY } from '../support/sample-recipe';

/** Every component of the app, found by its file name, so a new one is rendered here without being listed. */
const MODULES = import.meta.glob<Record<string, unknown>>('../../app/**/*.component.ts', { eager: true });

/** The required inputs of the components that have some. */
const INPUTS: Record<string, Record<string, unknown>> = {
  DoneMealComponent: { meal: { ...SAMPLE_MEAL, near: 'oggi a pranzo' } },
  FilterRowComponent: { label: 'Cucina', choices: [] },
  HeatLevelComponent: { level: 5 },
  IconComponent: { name: 'pot' },
  LoadProblemComponent: { problem: 'offline' },
  MealComponent: { day: MONDAY, meal: 'lunch' },
  NextMealComponent: { meal: { ...SAMPLE_MEAL, near: 'oggi a pranzo' } },
  OutcomeFormComponent: { recipe: SAMPLE_SUMMARY, day: MONDAY },
  RatingComponent: { rating: 'good' },
  RecipeCardComponent: { recipe: SAMPLE_SUMMARY },
  RecipeChoicesComponent: { chosen: [] },
  RecipeComponent: { id: SAMPLE_RECIPE.id },
  RecipeIngredientsComponent: { recipe: SAMPLE_RECIPE, servings: 2 },
  RecipeOutcomesComponent: { recipe: SAMPLE_RECIPE },
  RecipeShoppingComponent: { id: SAMPLE_RECIPE.id, servings: 2 },
  RecipeStepsComponent: { steps: SAMPLE_RECIPE.steps, done: [] },
  SearchFieldComponent: { label: 'Cerca tra le ricette', words: '' },
  ServingsComponent: { servings: 2 },
  ShoppingRowsComponent: { rows: [] },
  WeekMealComponent: { meal: SAMPLE_MEAL },
  WeekShoppingComponent: { recipes: [] },
};

/**
 * Whether an export is a component: Angular compiles a component's metadata into `ɵcmp`.
 *
 * @param value - an export of a component file.
 * @returns whether it is a component class.
 */
function isComponent(value: unknown): value is Type<unknown> {
  return typeof value === 'function' && 'ɵcmp' in value;
}

const COMPONENTS = Object.entries(MODULES).flatMap(([file, exports]) =>
  Object.values(exports)
    .filter(isComponent)
    .map(component => [component.name, file, component] as const),
);

describe('Given every component of the app', () => {
  it('Then the search found them', () => {
    expect.assertions(1);

    expect(COMPONENTS.length).toBeGreaterThan(5);
  });

  it.each(COMPONENTS)(
    'Then the template of %s renders, with no unknown element or property',
    (name, _file, component) => {
      expect.assertions(1);
      TestBed.configureTestingModule({
        providers: [
          provideZonelessChangeDetection(),
          provideRouter([]),
          provideHttpClient(),
          provideHttpClientTesting(),
          provideServiceWorker('service-worker.js', { enabled: false }),
        ],
      });

      const fixture = TestBed.createComponent(component);
      for (const [input, value] of Object.entries(INPUTS[name] ?? {})) fixture.componentRef.setInput(input, value);
      // Drawn once, without waiting for the api: the pages that ask it for something say that they are loading.
      fixture.detectChanges();

      expect((fixture.nativeElement as HTMLElement).innerHTML).not.toBe('');
    },
  );
});
