import { checkServiceTool } from './check-service.tool.ts';

export { CheckServiceTool } from './check-service.tool.ts';

/** Every tool of the MCP server, in the order `tools/list` gives them (app.ts). */
export const MCP_TOOLS = [checkServiceTool];
