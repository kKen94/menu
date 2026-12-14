import { IsIn, IsString } from 'class-validator';

/**
 * What `GET /api/health` answers: the api is up, and which build is running.
 *
 * Golden example of a dto: one class per shape on the wire, a class-validator decorator on every field (the api
 * validates requests with them, and the OpenAPI schema is generated from them), and one JSDoc line per field.
 */
export class HealthDto {
  /** `ok` whenever the api can answer at all. */
  @IsIn(['ok'])
  status!: 'ok';

  /** The version of the running build: the image tag in production, `dev` on a developer's machine. */
  @IsString()
  version!: string;

  /** `ok`: the database answered. When it does not, the api answers 503 with the error body instead. */
  @IsIn(['ok'])
  database!: 'ok';
}
