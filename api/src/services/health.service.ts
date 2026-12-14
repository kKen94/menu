import { deps } from '@deps';
import { type HealthReport, ServiceUnavailableError } from '@models';
import { healthRepository } from '@repositories';

/**
 * Says whether the api is healthy: it answers, and so does the database.
 *
 * Golden example of a service: the rules about the data, with no Koa and no MCP SDK, so a spec calls it directly,
 * without HTTP. The queries are in the repositories; what comes from outside (the environment) is read through
 * `deps()`, which each entry point binds. The api uses the one instance exported below.
 */
export class HealthService {
  /**
   * @returns the api's health and the running version, once the database has answered.
   * @throws ServiceUnavailableError when the database does not answer, with the driver's error as the cause.
   */
  async report(): Promise<HealthReport> {
    try {
      await healthRepository.ping();
    } catch (error: unknown) {
      throw new ServiceUnavailableError('The database does not answer', { cause: error });
    }
    return { status: 'ok', version: deps().environment.appVersion, database: 'ok' };
  }
}

/** The instance the controllers and the MCP tools use. */
export const healthService = new HealthService();
