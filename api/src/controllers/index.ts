import { HealthController } from './health.controller.ts';
import { RecipeController } from './recipe.controller.ts';

/** Every controller, in the order routing-controllers registers them (app.ts). */
export const CONTROLLERS = [HealthController, RecipeController];
