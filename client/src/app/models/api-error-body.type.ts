import type { HttpErrorDto } from 'dto';

/** The body the api answers every error with, whatever the route: the dto package's {@link HttpErrorDto}. */
export type ApiErrorBody = HttpErrorDto;
