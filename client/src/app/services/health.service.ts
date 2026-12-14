import { Injectable, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of } from 'rxjs';
import { HealthController } from '@api';
import type { ApiStatus } from '@models';

/**
 * Whether the api answers, asked once, when something first reads it: the shell shows a notice when it does not.
 *
 * Golden example of a facade: the only layer that calls the SDK, here `HealthController`, generated from the contract,
 * and it hands the pages a signal, never the SDK's types or an observable to subscribe to.
 */
@Injectable({ providedIn: 'root' })
export class HealthService {
  /** `unknown` until the api answers, then `up`; `down` when the request fails, the api's 503 included. */
  readonly status = toSignal(
    inject(HealthController)
      .get()
      .pipe(
        map((): ApiStatus => 'up'),
        catchError(() => of<ApiStatus>('down')),
      ),
    { initialValue: 'unknown' },
  );
}
