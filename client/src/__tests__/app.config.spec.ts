import { ViewportScroller } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { NgZone, ɵNoopNgZone } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { type Event, NavigationEnd, PreloadAllModules, PreloadingStrategy, Router, Scroll } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { SwUpdate } from '@angular/service-worker';
import { type Subject, firstValueFrom } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@models';
import { APP_CONFIG } from '../app/app.config';

describe('Given the providers the app starts with', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [...APP_CONFIG.providers, provideHttpClientTesting()] });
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

  it('Then the service worker is provided, and stays off on a development build', () => {
    expect.assertions(1);

    expect(TestBed.inject(SwUpdate).isEnabled).toBe(false);
  });
});
