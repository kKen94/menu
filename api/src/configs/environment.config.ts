import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { CONSTANTS } from '@constants';
import type { Environment } from '@models';

/**
 * The variables the api reads. All of them are required, but for the client's folder and the MCP token's file outside
 * production: the values for a developer's machine are in api/.env.local, the production ones in the image and the
 * compose file, so a variable missing in production stops the start instead of taking a value meant for somewhere else.
 */
const ENVIRONMENT_SCHEMA = z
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
    MENU_MCP_TOKEN_FILE: z
      .string()
      .trim()
      .min(1)
      .transform((path, context) => {
        let text: string;
        try {
          text = readFileSync(path, 'utf8');
        } catch (error: unknown) {
          const { code } = error as NodeJS.ErrnoException;
          context.addIssue({ code: 'custom', message: `The token's file ${path} cannot be read (${String(code)})` });
          return z.NEVER;
        }
        const token = text.replace(CONSTANTS.MCP.TOKEN.FILE_LINE_BREAKS, '');
        if (token.length < CONSTANTS.MCP.TOKEN.MIN_LENGTH || !CONSTANTS.MCP.TOKEN.PATTERN.test(token)) {
          context.addIssue({
            code: 'custom',
            message:
              `The token's file ${path} must hold one token of ${CONSTANTS.MCP.TOKEN.MIN_LENGTH} characters or more, ` +
              'made of letters, digits and -._~+/ (openssl rand -hex 32 > the file writes one)',
          });
          return z.NEVER;
        }
        return token;
      })
      .optional(),
  })
  .refine(variables => variables.NODE_ENV !== 'production' || variables.MENU_CLIENT_DIR !== undefined, {
    message: "Required in production: the folder of the client's build, which the api serves",
    path: ['MENU_CLIENT_DIR'],
  })
  .refine(variables => variables.NODE_ENV !== 'production' || variables.MENU_MCP_TOKEN_FILE !== undefined, {
    message: 'Required in production: the file with the token the MCP server’s callers send',
    path: ['MENU_MCP_TOKEN_FILE'],
  });

/**
 * Reads the environment and checks it: a variable that is missing or wrong (a port that is not a number, an unknown log
 * level, a token's file that cannot be read) stops the start with an error that names it, instead of the first request
 * failing later. The error never shows a secret: the database's address and the token are not in it.
 *
 * Golden example of a config: the only place that reads `process.env` (an ESLint rule keeps it so), converting each
 * value explicitly and returning a typed object the rest of the api receives through `deps()`.
 *
 * @param source - the variables to read: `process.env`, unless a spec passes its own.
 * @returns the checked configuration.
 * @throws Error listing every variable that is missing or wrong.
 */
export function loadEnvironment(source: Readonly<Record<string, string | undefined>> = process.env): Environment {
  const parsed = ENVIRONMENT_SCHEMA.safeParse(source);
  if (!parsed.success) {
    throw new Error(`The environment is not valid, so the api does not start:\n${z.prettifyError(parsed.error)}`);
  }
  const { NODE_ENV, PORT, LOG_LEVEL, APP_VERSION, MENU_DATABASE_URL, MENU_CLIENT_DIR } = parsed.data;
  return {
    nodeEnv: NODE_ENV,
    port: PORT,
    logLevel: LOG_LEVEL,
    appVersion: APP_VERSION,
    databaseUrl: MENU_DATABASE_URL,
    clientDir: MENU_CLIENT_DIR,
    mcpToken: parsed.data.MENU_MCP_TOKEN_FILE,
  };
}
