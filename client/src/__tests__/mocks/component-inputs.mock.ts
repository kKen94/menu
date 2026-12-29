import { MONDAY } from './day.mock';
import { SAMPLE_MEAL } from './plan.mock';
import { SAMPLE_RECIPE, SAMPLE_SUMMARY } from './recipe.mock';

/** The required inputs of the components that have some, by the name of the class. */
export const COMPONENT_INPUTS: Record<string, Record<string, unknown>> = {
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
  SwitchComponent: { isOn: false, name: 'a-title', about: 'a-text' },
  WeekMealComponent: { meal: SAMPLE_MEAL },
  WeekShoppingComponent: { recipes: [] },
};
