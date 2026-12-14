import { HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';
import { apiErrorOf } from '@helpers';

/**
 * Turns every failed request into an {@link ApiError}, so a facade reads one shape whatever went wrong; a failure that
 * is not HTTP, such as an interceptor after this one throwing, passes through unchanged. Golden example of an
 * interceptor: a function, registered in app.config.ts, with the work in helpers.
 */
export const errorInterceptor: HttpInterceptorFn = (request, next) =>
  next(request).pipe(
    catchError((error: unknown) =>
      throwError(() => (error instanceof HttpErrorResponse ? apiErrorOf(error.status, error.error) : error)),
    ),
  );
