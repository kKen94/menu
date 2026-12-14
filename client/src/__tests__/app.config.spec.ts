import { HttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { NgZone, ɵNoopNgZone } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { SwUpdate } from '@angular/service-worker';
import { firstValueFrom } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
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
