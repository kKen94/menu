import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  type ApplicationConfig,
  isDevMode,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { errorInterceptor } from '@interceptors';
import { APP_ROUTES } from './app.routes';

/**
 * The app's providers.
 *
 * - Change detection without zone.js: a signal read in a template, or an event, tells Angular what to refresh.
 * - HTTP through the fetch backend, Angular's default since version 22 (`withFetch()` is deprecated): the app reports
 *   no upload progress, the one thing `withXhr()` would add. Every failed request becomes an `ApiError`.
 * - The service worker caches the app, not the data (ADR 0008). It is off on `ng serve`, and registers once the app is
 *   stable, so it does not compete with the first page for the network.
 */
export const APP_CONFIG: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    provideRouter(APP_ROUTES),
    provideHttpClient(withInterceptors([errorInterceptor])),
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
  ],
};
