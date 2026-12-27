import { HealthController } from './health.controller.ts';
import { OutcomeController } from './outcome.controller.ts';
import { PlanController } from './plan.controller.ts';
import { RecipeController } from './recipe.controller.ts';
import { ShoppingController } from './shopping.controller.ts';

/** Every controller, in the order routing-controllers registers them (app.ts). */
export const CONTROLLERS = [HealthController, OutcomeController, PlanController, RecipeController, ShoppingController];
