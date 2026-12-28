import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  type ApplicationConfig,
  inject,
  isDevMode,
  provideBrowserGlobalErrorListeners,
  provideEnvironmentInitializer,
  provideZonelessChangeDetection,
} from '@angular/core';
import {
  PreloadAllModules,
  provideRouter,
  withComponentInputBinding,
  withInMemoryScrolling,
  withPreloading,
} from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { backFromServer, scrollBackOnceDrawn } from '@helpers';
import { errorInterceptor, releaseInterceptor } from '@interceptors';
import { ReleaseService } from '@services';
import { APP_ROUTES } from './app.routes';

/**
 * The app's providers.
 *
 * - Change detection without zone.js: a signal read in a template, or an event, tells Angular what to refresh.
 * - The router gives a page the parameters of its path as inputs, takes back to the point where a page was left, and
 *   loads the pages not open yet once the first one is, so each opens at once.
 * - HTTP through the fetch backend, Angular's default since version 22 (`withFetch()` is deprecated): the app reports
 *   no upload progress, the one thing `withXhr()` would add. Every failed request becomes an `ApiError`.
 * - The service worker caches the app, not the data (ADR 0008), and every page opens from there (ADR 0027). It is
 *   Angular's, with a net under it (public/service-worker.js). It is off on `ng serve`, and registers once the app is
 *   stable, so it does not compete with the first page for the network.
 * - A page asked of the server, for its login, has its own address again before the router reads it.
 * - When the api runs another release, the app starts again on it by itself (ADR 0023).
 */
export const APP_CONFIG: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    provideRouter(
      APP_ROUTES,
      withComponentInputBinding({ queryParams: false }),
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled' }),
      withPreloading(PreloadAllModules),
    ),
    provideEnvironmentInitializer(backFromServer),
    provideEnvironmentInitializer(scrollBackOnceDrawn),
    provideEnvironmentInitializer(() => void inject(ReleaseService)),
    provideHttpClient(withInterceptors([errorInterceptor, releaseInterceptor])),
    provideServiceWorker('service-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
  ],
};
