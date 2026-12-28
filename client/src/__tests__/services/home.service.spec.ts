import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CONSTANTS } from '@constants';
import { errorInterceptor } from '@interceptors';
import { HomeService } from '@services';

const KEY = CONSTANTS.HOME_STORAGE_KEY;
const WEBHOOK = 'http://home.test/api/webhook/a-secret-name';

describe('Given Home Assistant, as the app knows it', () => {
  let home: HomeService;
  let http: HttpTestingController;

  /** Opens the app, as if for the first time: nothing is left of it but what the browser kept. */
  const openApp = (): void => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    home = TestBed.inject(HomeService);
  };

  /** Lets the service follow what just happened: it does it a moment later. */
  const settle = async (): Promise<void> => {
    TestBed.tick();
    await new Promise(resolve => setTimeout(resolve));
    TestBed.tick();
  };

  /**
   * Asks whether it is connected, and answers for the api.
   *
   * @param connected - whether it is.
   */
  const know = async (connected: boolean): Promise<void> => {
    home.refresh();
    await settle();
    http.expectOne('/api/home').flush({ connected });
    await settle();
  };

  beforeEach(() => {
    localStorage.clear();
    openApp();
  });

  it('Then nothing is known of it until somebody asks', async () => {
    expect.assertions(3);
    await settle();

    expect(http.match(() => true)).toHaveLength(0);
    expect(home.home().value).toBeUndefined();

    await know(true);

    expect(home.home().value).toEqual({ connected: true });
  });

  it('Then once connected the timers ring there, the address goes to the api, and nothing keeps it here', async () => {
    expect.assertions(5);
    await know(false);

    const connecting = home.connect(WEBHOOK);
    const asked = http.expectOne('/api/home');
    asked.flush(null);
    await settle();

    await expect(connecting).resolves.toBeUndefined();
    expect([asked.request.method, asked.request.body]).toEqual(['PUT', { webhook: WEBHOOK }]);
    expect(home.home().value).toEqual({ connected: true });
    expect(home.answer()).toBe('taken');
    expect(JSON.stringify(localStorage)).not.toContain('a-secret-name');
  });

  it.each([
    ['no_receipt', 'an address nobody answers from', 400],
    ['failed', 'an error of the api', 500],
    ['offline', 'a network that loses it', 0],
  ])('Then the reason is %s for %s, and nothing changes', async (reason, _case, status) => {
    expect.assertions(3);
    await know(false);

    const connecting = home.connect(WEBHOOK);
    const asked = http.expectOne('/api/home');
    if (status === 0) asked.error(new ProgressEvent('error'));
    else asked.flush(null, { status, statusText: 'No' });
    await settle();

    await expect(connecting).resolves.toBe(reason);
    expect(home.home().value).toEqual({ connected: false });
    expect(home.answer()).toBe('not_connected');
  });

  it('Then once disconnected the app rings by itself', async () => {
    expect.assertions(4);
    await know(true);
    home.hear('taken');

    const disconnecting = home.disconnect();
    const asked = http.expectOne('/api/home');
    asked.flush(null);
    await settle();

    await expect(disconnecting).resolves.toBeUndefined();
    expect(asked.request.method).toBe('DELETE');
    expect(home.home().value).toEqual({ connected: false });
    expect(home.answer()).toBe('not_connected');
  });

  it('Then one that cannot be disconnected is still there, and says why', async () => {
    expect.assertions(2);
    await know(true);

    const disconnecting = home.disconnect();
    http.expectOne('/api/home').error(new ProgressEvent('error'));
    await settle();

    await expect(disconnecting).resolves.toBe('offline');
    expect(home.home().value).toEqual({ connected: true });
  });

  it('Then what it made of the last timer is still known when the app opens again', () => {
    expect.assertions(3);

    expect(home.answer()).toBe('not_connected');

    home.hear('taken');

    expect(localStorage.getItem(KEY)).toBe('taken');

    openApp();

    expect(home.answer()).toBe('taken');
  });

  it('Then a browser that refuses its storage knows it until the app closes', () => {
    expect.assertions(2);
    const refuse = (): never => {
      throw new DOMException('The storage is off.', 'SecurityError');
    };
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(refuse);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse);
    openApp();

    expect(home.answer()).toBe('not_connected');

    home.hear('no_answer');

    expect(home.answer()).toBe('no_answer');
  });
});
