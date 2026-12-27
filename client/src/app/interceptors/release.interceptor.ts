import { HttpErrorResponse, type HttpEvent, type HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { finalize, tap } from 'rxjs';
import { CONSTANTS } from '@constants';
import { API_RELEASE, HOLDS } from '@helpers';

/**
 * Learns from the requests what the app has to know before it starts again on another release (ADR 0023): the release
 * each answer comes from, a refusal included, and whether a change is still on its way. An answer that does not say its
 * release tells nothing: a proxy gave it, such as the page of the login. One the network has lost takes away what was
 * known: there is no way to load another release then.
 */
export const releaseInterceptor: HttpInterceptorFn = (request, next) => {
  const holds = inject(HOLDS);
  const release = inject(API_RELEASE);
  const read = (answer: unknown): void => {
    if (!(answer instanceof HttpResponse) && !(answer instanceof HttpErrorResponse)) return;
    const known = answer.status === 0 ? undefined : release();
    release.set(answer.headers.get(CONSTANTS.RELEASE_HEADER) ?? known);
  };
  const isOnItsWay = (): boolean => true;
  if (request.method !== 'GET') holds.add(isOnItsWay);
  return next(request).pipe(
    tap<HttpEvent<unknown>>({ next: read, error: read }),
    finalize(() => holds.delete(isOnItsWay)),
  );
};
