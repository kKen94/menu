import { z } from 'zod';
import type { Environment } from '@models';
import { environmentSchema } from '@schemas';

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
  const parsed = environmentSchema.safeParse(source);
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
