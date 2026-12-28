import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { type EnvironmentProviders, type Provider, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { CLOCK } from '@helpers';
import { errorInterceptor } from '@interceptors';
import { APP_ROUTES } from '../../app/app.routes';

/** A page of the app, open in a spec. */
export interface OpenPage {
  /** The api, as the spec answers for it. */
  http: HttpTestingController;
  /** Reads the page's element: another page opens in another one. */
  element: () => HTMLElement;
  /** Lets the page follow what just happened, such as an answer: it does it a moment later. */
  settle: () => Promise<void>;
  /** Goes to another address of the app. */
  goTo: (url: string) => Promise<void>;
}

/**
 * Opens a page of the app by its address.
 *
 * @param url - the address.
 * @param now - reads the clock; the real one when the case does not depend on it.
 * @param others - what else the page needs, such as a browser that shows notifications.
 * @returns the page, which waits for the api's answers.
 */
export async function openPage(
  url: string,
  now: () => Date = (): Date => new Date(),
  others: (Provider | EnvironmentProviders)[] = [],
): Promise<OpenPage> {
  TestBed.configureTestingModule({
    providers: [
      provideZonelessChangeDetection(),
      provideRouter(APP_ROUTES, withComponentInputBinding({ queryParams: false })),
      provideHttpClient(withInterceptors([errorInterceptor])),
      provideHttpClientTesting(),
      { provide: CLOCK, useValue: now },
      ...others,
    ],
  });
  const harness = await RouterTestingHarness.create(url);
  return {
    http: TestBed.inject(HttpTestingController),
    element: (): HTMLElement => harness.routeNativeElement as HTMLElement,
    settle: async (): Promise<void> => {
      harness.detectChanges();
      await new Promise(resolve => setTimeout(resolve));
      harness.detectChanges();
    },
    goTo: async (address): Promise<void> => {
      await harness.navigateByUrl(address);
    },
  };
}
