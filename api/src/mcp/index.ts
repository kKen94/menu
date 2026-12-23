import { checkServiceTool } from './check-service.tool.ts';
import { createRecipeTool } from './create-recipe.tool.ts';
import { getRecipeTool } from './get-recipe.tool.ts';
import { searchRecipesTool } from './search-recipes.tool.ts';
import { updateRecipeTool } from './update-recipe.tool.ts';

export { CheckServiceTool } from './check-service.tool.ts';
export { CreateRecipeTool } from './create-recipe.tool.ts';
export { GetRecipeTool } from './get-recipe.tool.ts';
export { SearchRecipesTool } from './search-recipes.tool.ts';
export { UpdateRecipeTool } from './update-recipe.tool.ts';

/** Every tool of the MCP server, in the order `tools/list` gives them (app.ts). */
export const MCP_TOOLS = [checkServiceTool, searchRecipesTool, getRecipeTool, createRecipeTool, updateRecipeTool];
