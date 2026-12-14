import { IsInt, IsObject, IsOptional, IsString } from 'class-validator';

/**
 * The body of every error the api sends, whatever the route and the status (ADR 0003): every error response in the
 * contract points at this schema.
 */
export class HttpErrorDto {
  /** The HTTP status of the response, repeated in the body. */
  @IsInt()
  code!: number;

  /** What kind of error it is, such as `NotFoundError` or `ServiceUnavailableError`. */
  @IsString()
  name!: string;

  /** What went wrong, written for the caller: never a stack trace or an internal detail. */
  @IsString()
  message!: string;

  /** Details, only when there are some: a request that fails validation lists each invalid field under `validations`. */
  @IsOptional()
  @IsObject()
  errors?: Record<string, unknown>;
}
