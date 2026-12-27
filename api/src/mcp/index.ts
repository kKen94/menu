import { addToShoppingListTool } from './add-to-shopping-list.tool.ts';
import { checkServiceTool } from './check-service.tool.ts';
import { createRecipeTool } from './create-recipe.tool.ts';
import { getRecipeTool } from './get-recipe.tool.ts';
import { getShoppingListTool } from './get-shopping-list.tool.ts';
import { getWeekPlanTool } from './get-week-plan.tool.ts';
import { planMealsTool } from './plan-meals.tool.ts';
import { recordOutcomeTool } from './record-outcome.tool.ts';
import { removeFromShoppingListTool } from './remove-from-shopping-list.tool.ts';
import { searchRecipesTool } from './search-recipes.tool.ts';
import { updateRecipeTool } from './update-recipe.tool.ts';

export { AddToShoppingListTool } from './add-to-shopping-list.tool.ts';
export { CheckServiceTool } from './check-service.tool.ts';
export { CreateRecipeTool } from './create-recipe.tool.ts';
export { GetRecipeTool } from './get-recipe.tool.ts';
export { GetShoppingListTool } from './get-shopping-list.tool.ts';
export { GetWeekPlanTool } from './get-week-plan.tool.ts';
export { PlanMealsTool } from './plan-meals.tool.ts';
export { RecordOutcomeTool } from './record-outcome.tool.ts';
export { RemoveFromShoppingListTool } from './remove-from-shopping-list.tool.ts';
export { SearchRecipesTool } from './search-recipes.tool.ts';
export { UpdateRecipeTool } from './update-recipe.tool.ts';

/** Every tool of the MCP server, in the order `tools/list` gives them (app.ts). */
export const MCP_TOOLS = [
  checkServiceTool,
  searchRecipesTool,
  getRecipeTool,
  createRecipeTool,
  updateRecipeTool,
  recordOutcomeTool,
  getWeekPlanTool,
  planMealsTool,
  getShoppingListTool,
  addToShoppingListTool,
  removeFromShoppingListTool,
];
