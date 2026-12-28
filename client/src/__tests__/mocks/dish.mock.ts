import type { PlannedDish } from '@models';
import { dish } from '../support/sample-plan';

// The recipes of the sample plans.

export const PASTA = dish('lemon-pasta');

/** For four, in an hour. */
export const SOUP = dish('leek-soup', { cuisine: 'France', totalMinutes: 60, servings: 4 });

/** The same, which did not turn out well the last time. */
export const SOUP_TO_REDO: PlannedDish = { ...SOUP, lastOutcome: { day: '2026-12-20', rating: 'redo' } };

/** For six, of no cuisine. */
export const SALAD = dish('green-salad', { cuisine: undefined, servings: 6 });

/** The pasta alone, as the api answers for all the recipes. */
export const PASTA_ALONE = { recipes: [PASTA], cuisines: [], tags: [] };
