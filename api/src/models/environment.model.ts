import type { CONSTANTS } from '@constants';

/** The api's configuration, read from the environment once, at startup. */
export interface Environment {
  /** `development` prints readable log lines; `test` and `production` print JSON. */
  nodeEnv: (typeof CONSTANTS.NODE_ENVIRONMENTS)[number];
  /** The port the HTTP server listens on. */
  port: number;
  /** The least severe level the logger writes. */
  logLevel: (typeof CONSTANTS.LOG_LEVELS)[number];
  /** The running build's version, which `GET /api/health` answers with. */
  appVersion: string;
  /** Where Postgres is, as `postgres://user:password@host:port/database`: it can hold a password, so it is never logged. */
  databaseUrl: string;
  /**
   * The folder of the client's build, which the api serves; required in production. Left out on a developer's machine,
   * where `ng serve` serves the client.
   */
  clientDir?: string;
  /**
   * The token the MCP server's callers send in `Authorization: Bearer <token>`, read from the file `MENU_MCP_TOKEN_FILE`
   * names; required in production. Left out on a developer's machine, where `/mcp` is then off. A secret: never logged,
   * never sent back.
   */
  mcpToken?: string;
}
