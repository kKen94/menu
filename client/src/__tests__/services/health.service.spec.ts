import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { HealthService } from '@services';

describe('Given the health facade', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  it('Then it asks the api once, and the status is unknown until the answer', () => {
    expect.assertions(2);

    const health = TestBed.inject(HealthService);

    expect(health.status()).toBe('unknown');
    expect(http.match('/api/health')).toHaveLength(1);
  });

  it('Then an answer makes it up', () => {
    expect.assertions(1);
    const health = TestBed.inject(HealthService);

    http.expectOne('/api/health').flush({ status: 'ok', version: 'dev', database: 'ok' });

    expect(health.status()).toBe('up');
  });

  it.each([
    ['the database is down', 503],
    ['the api fails', 500],
  ])('Then it is down when %s', (_case, status) => {
    expect.assertions(1);
    const health = TestBed.inject(HealthService);

    http
      .expectOne('/api/health')
      .flush({ code: status, name: 'Error', message: 'down' }, { status, statusText: 'Error' });

    expect(health.status()).toBe('down');
  });

  it('Then it is down when no answer comes', () => {
    expect.assertions(1);
    const health = TestBed.inject(HealthService);

    http.expectOne('/api/health').error(new ProgressEvent('error'));

    expect(health.status()).toBe('down');
  });
});
