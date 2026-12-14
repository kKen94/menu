import { HealthDto } from 'dto';
import { Get, JsonController } from 'routing-controllers';
import { toHealthDto } from '@mappers';
import { healthService } from '@services';

/**
 * `GET /api/health`: answers while the api is up, with the running version, for the container's health check and for
 * the smoke test after a release.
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
  get(): HealthDto {
    return toHealthDto(healthService.report());
  }
}
