import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SwPush } from '@angular/service-worker';
import { TimeoutError, throwError } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { errorInterceptor } from '@interceptors';
import { NotificationService } from '@services';
import { PUBLIC_KEY } from '../mocks/push.mock';
import { type FakePush, subscriptionWith, useFakePush } from '../support/fake-push';

describe('Given the notifications', () => {
  let http: HttpTestingController;

  /**
   * Opens the app.
   *
   * @param push - the browser's side of them.
   * @returns the app's side.
   */
  const openApp = ({ provider }: FakePush): NotificationService => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        provider,
      ],
    });
    http = TestBed.inject(HttpTestingController);
    return TestBed.inject(NotificationService);
  };

  /** Lets the service follow what just happened: it does it a moment later. */
  const settle = (): Promise<void> => new Promise(resolve => setTimeout(resolve));

  /** Gives the app the api's key. */
  const giveKey = async (): Promise<void> => {
    await settle();
    http.expectOne('/api/push/key').flush({ publicKey: PUBLIC_KEY });
    await settle();
  };

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('When the person has not said anything of them', () => {
    it('Then they are to be allowed, and the api hears nothing', async () => {
      expect.assertions(2);
      const notifications = openApp(useFakePush('default'));

      await notifications.register();

      expect(notifications.state()).toBe('ask');
      expect(http.match(() => true)).toHaveLength(0);
    });

    it('Then once allowed the api learns where to send them', async () => {
      expect.assertions(6);
      const push = useFakePush('default');
      const notifications = openApp(push);

      const allowed = notifications.allow();
      await giveKey();

      expect(notifications.state()).toBe('starting');

      const asked = http.expectOne('/api/push/device');
      asked.flush(null);
      await allowed;

      expect(push.ask).toHaveBeenCalledOnce();
      expect(push.subscribe).toHaveBeenCalledExactlyOnceWith({ serverPublicKey: PUBLIC_KEY });
      expect([asked.request.method, asked.request.body]).toEqual([
        'PUT',
        {
          endpoint: 'https://push.example.com/device',
          p256dh: 'the key',
          auth: 'the secret',
          origin: location.origin,
        },
      ]);
      expect(notifications.state()).toBe('on');
      expect(notifications.problem()).toBeUndefined();
    });

    it('Then once refused there are none, and nobody asks again', async () => {
      expect.assertions(2);
      const push = useFakePush('default');
      push.ask.mockResolvedValue('denied');
      const notifications = openApp(push);

      await notifications.allow();

      expect(notifications.state()).toBe('off');
      expect(http.match(() => true)).toHaveLength(0);
    });
  });

  describe('When they are on already', () => {
    it('Then the api is told again where to send them, once each time the app opens', async () => {
      expect.assertions(3);
      const push = useFakePush('granted', subscriptionWith());
      const notifications = openApp(push);

      void notifications.register();
      void notifications.register();
      await giveKey();
      http.expectOne('/api/push/device').flush(null);
      await settle();
      void notifications.register();
      await settle();

      expect(http.match(() => true)).toHaveLength(0);
      expect(push.unsubscribe).not.toHaveBeenCalled();
      expect(notifications.state()).toBe('on');
    });

    it('Then a browser that receives the ones of another key starts again with this one', async () => {
      expect.assertions(2);
      const push = useFakePush('granted', subscriptionWith([1, 2, 3]));

      void openApp(push).register();
      await giveKey();

      expect(push.unsubscribe).toHaveBeenCalledOnce();
      expect(push.subscribe).toHaveBeenCalledOnce();
    });

    it('Then an api that cannot be reached is a problem, until it is told', async () => {
      expect.assertions(3);
      const notifications = openApp(useFakePush('granted'));

      void notifications.register();
      await settle();
      http.expectOne('/api/push/key').error(new ProgressEvent('error'));
      await settle();

      expect(notifications.problem()).toBe('offline');
      expect(notifications.state()).toBe('on');

      void notifications.register();
      await giveKey();
      http.expectOne('/api/push/device').flush(null);
      await settle();

      expect(notifications.problem()).toBeUndefined();
    });

    it('Then a service worker that is not there yet is a problem too, and is asked for again', async () => {
      expect.assertions(3);
      const push = useFakePush('granted');
      const { subscription } = push.provider.useValue;
      push.provider.useValue = { ...push.provider.useValue, subscription: throwError(() => new TimeoutError()) };
      const notifications = openApp(push);

      void notifications.register();
      await giveKey();

      expect(notifications.problem()).toBe('failed');
      expect(notifications.state()).toBe('on');

      Object.assign(TestBed.inject(SwPush), { subscription });
      void notifications.register();
      await giveKey();
      http.expectOne('/api/push/device').flush(null);
      await settle();

      expect(notifications.problem()).toBeUndefined();
    });

    it('Then a browser that has nowhere to receive them from has none', async () => {
      expect.assertions(2);
      const push = useFakePush('granted');
      push.subscribe.mockRejectedValue(new DOMException('No push service.', 'AbortError'));
      const notifications = openApp(push);

      void notifications.register();
      await giveKey();

      expect(notifications.state()).toBe('off');
      expect(notifications.problem()).toBeUndefined();
    });
  });

  it('Then there are none where the person has refused them', () => {
    expect.assertions(1);

    expect(openApp(useFakePush('denied')).state()).toBe('off');
  });

  it.each(['Notification', 'PushManager'])('Then there are none in a browser without %s', missing => {
    expect.assertions(1);
    const push = useFakePush('default');
    vi.unstubAllGlobals();
    vi.stubGlobal(missing === 'Notification' ? 'PushManager' : 'Notification', { permission: 'default' });

    expect(openApp(push).state()).toBe('off');
  });

  it('Then there are none without a service worker, as on a development build', () => {
    expect.assertions(1);
    const push = useFakePush('granted');
    push.provider.useValue = { ...push.provider.useValue, isEnabled: false };

    expect(openApp(push).state()).toBe('off');
  });
});
