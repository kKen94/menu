import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideServiceWorker } from '@angular/service-worker';
import { beforeEach, describe, expect, it } from 'vitest';
import { CONSTANTS } from '@constants';
import { CLOCK } from '@helpers';
import { APP_ROUTES } from '../app/app.routes';

describe('Given the pages of the app', () => {
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideRouter(APP_ROUTES, withComponentInputBinding({ queryParams: false })),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideServiceWorker('service-worker.js', { enabled: false }),
        { provide: CLOCK, useValue: (): Date => new Date('2026-12-28T08:00:00Z') },
      ],
    });
    harness = await RouterTestingHarness.create();
  });

  it.each(CONSTANTS.NAV_LINKS)('Then $path opens its page, titled $label', async ({ path, label }) => {
    expect.assertions(3);

    await harness.navigateByUrl(path);

    expect(TestBed.inject(Router).url).toBe(path);
    // Oggi is titled by its day.
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe(
      path === '/oggi' ? 'lunedì 28 dicembre' : label,
    );
    expect(document.title).toBe(`${label} · Menu`);
  });

  it.each([
    ['/settimana/2026-12-28/pranzo', 'Pranzo'],
    ['/settimana/2026-12-28/cena', 'Cena'],
  ])('Then %s opens that meal', async (url, title) => {
    expect.assertions(2);

    await harness.navigateByUrl(url);

    expect(TestBed.inject(Router).url).toBe(url);
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe(title);
  });

  it('Then /impostazioni opens the settings', async () => {
    expect.assertions(2);

    await harness.navigateByUrl('/impostazioni');

    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe('Impostazioni');
    expect(document.title).toBe('Impostazioni · Menu');
  });

  it.each([
    ['/'],
    ['/no-such-page'],
    ['/ricette/a/b'],
    ['/settimana/2026-02-30/pranzo'],
    ['/settimana/2026-12-28/colazione'],
  ])('Then %s opens Oggi', async url => {
    expect.assertions(1);

    await harness.navigateByUrl(url);

    expect(TestBed.inject(Router).url).toBe('/oggi');
  });
});
