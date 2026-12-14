import { HealthDto } from 'dto';
import { Get, JsonController } from 'routing-controllers';
import { toHealthDto } from '@mappers';
import { healthService } from '@services';

/**
 * `GET /api/health`: answers 200 while the api and the database are up, with the running version, and 503 when the
 * database does not answer. The container's health check and the smoke test after a release will call it (ADR 0010).
 *
 * Golden example of a controller: it declares the route and the shape of what goes in and out, and nothing else; the
 * work is in the service, the change of shape in the mapper.
 */
@JsonController('/health')
export class HealthController {
  /**
   * @returns the api's health, as the client reads it.
   */
  @Get()
  async get(): Promise<HealthDto> {
    return toHealthDto(await healthService.report());
  }
}
