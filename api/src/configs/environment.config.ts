import { z } from 'zod';

/** The levels the logger knows (winston's), from the most to the least severe. */
const LOG_LEVELS = ['error', 'warn', 'info', 'http', 'verbose', 'debug', 'silly'] as const;

/**
 * The variables the api reads. All of them are required: the values for a developer's machine are in api/.env.local,
 * the production ones in the compose file, so a variable missing in production stops the start instead of taking a
 * value meant for somewhere else.
 */
const ENVIRONMENT_SCHEMA = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']),
  PORT: z.coerce.number().int().min(1).max(65_535),
  LOG_LEVEL: z.enum(LOG_LEVELS),
  APP_VERSION: z.string().trim().min(1),
  // Prefixed: DATABASE_URL is a name many tools read. One exported in the shell for another project would win over
  // api/.env.local, because Node lets the environment win over an env file, and the api would migrate that database.
  MENU_DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
});

/** The api's configuration, read from the environment once, at startup. */
export interface Environment {
  /** `development` prints readable log lines; `test` and `production` print JSON. */
  nodeEnv: 'development' | 'test' | 'production';
  /** The port the HTTP server listens on. */
  port: number;
  /** The least severe level the logger writes. */
  logLevel: (typeof LOG_LEVELS)[number];
  /** The running build's version, which `GET /api/health` answers with. */
  appVersion: string;
  /** Where Postgres is, as `postgres://user:password@host:port/database`: it can hold a password, so it is never logged. */
  databaseUrl: string;
}

/**
 * Reads the environment and checks it: a variable that is missing or wrong (a port that is not a number, an unknown log
 * level) stops the start with an error that names it, instead of the first request failing later.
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
  const { NODE_ENV, PORT, LOG_LEVEL, APP_VERSION, MENU_DATABASE_URL } = parsed.data;
  return {
    nodeEnv: NODE_ENV,
    port: PORT,
    logLevel: LOG_LEVEL,
    appVersion: APP_VERSION,
    databaseUrl: MENU_DATABASE_URL,
  };
}
