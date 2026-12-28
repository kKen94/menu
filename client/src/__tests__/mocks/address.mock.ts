import { MONDAY, SUNDAY } from './day.mock';

// The pages the specs open, and the addresses of the api they answer for.

/** The page of the sample recipe. */
export const RECIPE_PAGE = '/ricette/lemon-pasta';

/** The page where the lunch of the sample Monday is chosen. */
export const MEAL_PAGE = `/settimana/${MONDAY}/pranzo`;

export const RECIPES_URL = '/api/recipes';

/** The sample recipe, and how it turned out on the Sunday of the samples. */
export const RECIPE_URL = '/api/recipes/lemon-pasta';
export const OUTCOME_URL = `${RECIPE_URL}/outcomes/${SUNDAY}`;

/** Where the meals of the plan are changed. */
export const MEALS_URL = '/api/plan/meals';

/** Where Home Assistant is connected. */
export const HOME_URL = '/api/home';
