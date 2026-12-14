import { deps } from '@deps';
import type { HealthReport } from '@models';

/**
 * Says whether the api is healthy.
 *
 * Golden example of a service: the rules about the data, with no Koa and no MCP SDK, so a spec calls it directly,
 * without HTTP. What comes from outside (the environment, later the database) is read through `deps()`, which each
 * entry point binds. The api uses the one instance exported below.
 */
export class HealthService {
  /**
   * @returns the api's health and the running version.
   */
  report(): HealthReport {
    return { status: 'ok', version: deps().environment.appVersion };
  }
}

/** The instance the controllers and the MCP tools use. */
export const healthService = new HealthService();
