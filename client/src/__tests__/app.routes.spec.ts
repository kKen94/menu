import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { CONSTANTS } from '@constants';
import { APP_ROUTES } from '../app/app.routes';

describe('Given the pages of the app', () => {
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideRouter(APP_ROUTES),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    harness = await RouterTestingHarness.create();
  });

  it.each(CONSTANTS.NAV_LINKS)('Then $path opens its page, titled $label', async ({ path, label }) => {
    expect.assertions(3);

    await harness.navigateByUrl(path);

    expect(TestBed.inject(Router).url).toBe(path);
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe(label);
    expect(document.title).toBe(`${label} · Menu`);
  });

  it.each([['/'], ['/no-such-page'], ['/ricette/a/b']])('Then %s opens Oggi', async url => {
    expect.assertions(1);

    await harness.navigateByUrl(url);

    expect(TestBed.inject(Router).url).toBe('/oggi');
  });
});
