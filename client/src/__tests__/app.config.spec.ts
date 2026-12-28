import { ViewportScroller } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { NgZone, ɵNoopNgZone } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { type Event, NavigationEnd, PreloadAllModules, PreloadingStrategy, Router, Scroll } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { SwUpdate } from '@angular/service-worker';
import { type Subject, firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PAGE_RELEASE } from '@helpers';
import { ApiError } from '@models';
import { APP_CONFIG } from '../app/app.config';

describe('Given the providers the app starts with', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [...APP_CONFIG.providers, provideHttpClientTesting()] });
  });

  afterEach(() => {
    vi.useRealTimers();
    history.replaceState(null, '', '/');
  });

  it('Then change detection runs without zone.js', () => {
    expect.assertions(1);

    expect(TestBed.inject(NgZone)).toBeInstanceOf(ɵNoopNgZone);
  });

  it('Then the router knows the pages', async () => {
    expect.assertions(1);
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/');

    expect(TestBed.inject(Router).url).toBe('/oggi');
  });

  it('Then a page gets the parameters of its path', async () => {
    expect.assertions(1);
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/ricette/lemon-pasta');

    expect(TestBed.inject(HttpTestingController).expectOne('/api/recipes/lemon-pasta').request.method).toBe('GET');
  });

  it('Then the login that comes back to a page leaves its address as it was', () => {
    expect.assertions(1);
    history.replaceState(null, '', '/spesa?ngsw-bypass');

    TestBed.inject(Router);

    expect(location.href).toBe(`${location.origin}/spesa`);
  });

  it('Then going back takes to the point where a page was left', () => {
    expect.assertions(1);
    const scrollToPosition = vi.spyOn(TestBed.inject(ViewportScroller), 'scrollToPosition').mockReturnValue();

    // The router says it only in an app that has started, and this spec starts none.
    (TestBed.inject(Router).events as Subject<Event>).next(
      new Scroll(new NavigationEnd(1, '/ricette', '/ricette'), [0, 640], null),
    );
    TestBed.tick();

    expect(scrollToPosition).toHaveBeenCalledExactlyOnceWith([0, 640]);
  });

  it('Then the pages not open yet load in the background', () => {
    expect.assertions(1);

    expect(TestBed.inject(PreloadingStrategy)).toBeInstanceOf(PreloadAllModules);
  });

  it('Then a failed request becomes an ApiError', async () => {
    expect.assertions(1);
    const request = firstValueFrom(TestBed.inject(HttpClient).get('/api/health'));

    TestBed.inject(HttpTestingController).expectOne('/api/health').error(new ProgressEvent('error'));

    await expect(request).rejects.toBeInstanceOf(ApiError);
  });

  it('Then an answer from another release has the app look for it', async () => {
    expect.assertions(1);
    // The new release never arrives: this page has nowhere to start again.
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    TestBed.overrideProvider(PAGE_RELEASE, { useValue: 'd3c2b1a' });
    const updates = TestBed.inject(SwUpdate);
    vi.spyOn(updates, 'isEnabled', 'get').mockReturnValue(true);
    const checkForUpdate = vi.spyOn(updates, 'checkForUpdate').mockReturnValue(new Promise(() => undefined));
    const request = firstValueFrom(TestBed.inject(HttpClient).get('/api/health'));

    TestBed.inject(HttpTestingController)
      .expectOne('/api/health')
      .flush({}, { headers: { 'X-Release': 'a1b2c3d' } });
    await request;
    TestBed.tick();

    expect(checkForUpdate).toHaveBeenCalledExactlyOnceWith();
  });

  it('Then the service worker is provided, and stays off on a development build', () => {
    expect.assertions(1);

    expect(TestBed.inject(SwUpdate).isEnabled).toBe(false);
  });
});
