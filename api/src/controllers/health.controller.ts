import { HealthDto, HttpErrorDto } from 'dto';
import { Get, JsonController } from 'routing-controllers';
import { OpenAPI, ResponseSchema } from 'routing-controllers-openapi';
import { toHealthDto } from '@mappers';
import { healthService } from '@services';

/**
 * `GET /api/health`: answers 200 while the api and the database are up, with the running version, and 503 when the
 * database does not answer. The container's health check and the smoke test after a release will call it (ADR 0010).
 *
 * Golden example of a controller: it declares the route, the shape of what goes in and out, and what the contract says
 * about them (ADR 0003), and nothing else; the work is in the service, the change of shape in the mapper.
 */
@JsonController('/health')
export class HealthController {
  /**
   * @returns the api's health, as the client reads it.
   */
  @Get()
  @OpenAPI({
    summary: 'Whether the api and its database are up',
    description:
      'For the container’s health check and the smoke test after a release. While the api and its database are up, ' +
      'it answers 200 with `status` `ok`, the running build’s `version` (the image tag in production, `dev` on a ' +
      'developer’s machine) and `database` `ok`. When the database does not answer, it answers 503 with the error body.',
  })
  @ResponseSchema(HealthDto, { description: 'The api and its database are up.' })
  @ResponseSchema(HttpErrorDto, { statusCode: 503, description: 'The database does not answer.' })
  async get(): Promise<HealthDto> {
    return toHealthDto(await healthService.report());
  }
}
