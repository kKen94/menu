import { z } from 'zod';
import { CONSTANTS } from '@constants';
import { readMcpToken } from '@helpers';

/**
 * The variables the api reads. All of them are required, but for the client's folder and the MCP token's file outside
 * production: the values for a developer's machine are in api/.env.local, the production ones in the image and the
 * compose file, so a variable missing in production stops the start instead of taking a value meant for somewhere else.
 */
export const environmentSchema = z
  .object({
    NODE_ENV: z.enum(CONSTANTS.NODE_ENVIRONMENTS),
    PORT: z.coerce.number().int().min(1).max(65_535),
    LOG_LEVEL: z.enum(CONSTANTS.LOG_LEVELS),
    APP_VERSION: z.string().trim().min(1),
    // Prefixed: DATABASE_URL is a name many tools read. One exported in the shell for another project would win over
    // api/.env.local, because Node lets the environment win over an env file, and the api would migrate that database.
    MENU_DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    // The folder of the client's build. The image sets it; on a developer's machine `ng serve` serves the client instead.
    MENU_CLIENT_DIR: z.string().trim().min(1).optional(),
    // The file that holds the token the MCP server's callers send (ADR 0007), read here, once. A secret goes in a file,
    // never in a variable: a container's variables are shown in clear by `docker inspect` and by the tools that manage
    // containers. Outside production it may be left out, and /mcp is off.
    MENU_MCP_TOKEN_FILE: z.string().trim().min(1).transform(readMcpToken).optional(),
  })
  .refine(variables => variables.NODE_ENV !== 'production' || variables.MENU_CLIENT_DIR !== undefined, {
    message: "Required in production: the folder of the client's build, which the api serves",
    path: ['MENU_CLIENT_DIR'],
  })
  .refine(variables => variables.NODE_ENV !== 'production' || variables.MENU_MCP_TOKEN_FILE !== undefined, {
    message: 'Required in production: the file with the token the MCP server’s callers send',
    path: ['MENU_MCP_TOKEN_FILE'],
  });
