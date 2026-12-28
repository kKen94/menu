import { AlarmController } from './alarm.controller.ts';
import { HealthController } from './health.controller.ts';
import { HomeController } from './home.controller.ts';
import { OutcomeController } from './outcome.controller.ts';
import { PlanController } from './plan.controller.ts';
import { PushController } from './push.controller.ts';
import { RecipeController } from './recipe.controller.ts';
import { ShoppingController } from './shopping.controller.ts';

/** Every controller, in the order routing-controllers registers them (app.ts). */
export const CONTROLLERS = [
  AlarmController,
  HealthController,
  HomeController,
  OutcomeController,
  PlanController,
  PushController,
  RecipeController,
  ShoppingController,
];
