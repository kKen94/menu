import { DOCUMENT, Injectable, computed, inject, signal } from '@angular/core';
import { SwPush } from '@angular/service-worker';
import { TimeoutError, firstValueFrom, timeout } from 'rxjs';
import { PushController } from '@api';
import { CONSTANTS } from '@constants';
import { isSubscribedTo, loadProblemOf, pushDeviceOf } from '@helpers';
import { type AlertState, ApiError, type LoadProblem } from '@models';

/**
 * The notifications of this phone, or computer (C3, ADR 0022): the person allows them once, and the api learns where to
 * send them. An iPhone has them only in the app installed on its Home screen.
 */
@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly api = inject(PushController);
  private readonly document = inject(DOCUMENT);
  private readonly push = inject(SwPush);
  private readonly options = { timeout: CONSTANTS.ALARM.TIMEOUT_MS };
  private readonly permission = signal(this.isSupported() ? Notification.permission : 'denied');
  private readonly failure = signal<LoadProblem | undefined>(undefined);
  /** Whether the person has just been asked: the answer, and what comes after it, can take a while. */
  private readonly isStarting = signal(false);
  /** Whether the api knows this device, or is being told: once each time the app opens is enough. */
  private isRegistered = false;

  /** Whether they are on, are being turned on, are to be allowed, or cannot be there. */
  readonly state = computed<AlertState>(() => {
    if (this.isStarting()) return 'starting';
    const permission = this.permission();
    if (permission === 'default') return 'ask';
    return permission === 'granted' ? 'on' : 'off';
  });
  /** Why the api does not know this device; nothing once it does. */
  readonly problem = this.failure.asReadonly();

  /** Asks the person to allow them. The browser wants a press for this: so it goes in the handler of one. */
  async allow(): Promise<void> {
    this.isStarting.set(true);
    this.permission.set(await Notification.requestPermission());
    await this.register();
    this.isStarting.set(false);
  }

  /** Tells the api where to send them, when they are on and it does not know yet. */
  async register(): Promise<void> {
    if (this.permission() !== 'granted' || this.isRegistered) return;
    this.isRegistered = true;
    try {
      const { publicKey } = await firstValueFrom(this.api.key(this.options));
      const subscription = await this.subscribe(publicKey);
      const device = pushDeviceOf(subscription, this.document.location.origin);
      await firstValueFrom(this.api.addDevice(device, this.options));
      this.failure.set(undefined);
    } catch (error) {
      if (error instanceof ApiError || error instanceof TimeoutError) {
        this.isRegistered = false;
        this.failure.set(loadProblemOf(error));
      } else {
        // The browser says it can show them, and then has nowhere to receive them from: trying again changes nothing.
        this.permission.set('denied');
      }
    }
  }

  /**
   * Has the browser receive the notifications of the api.
   *
   * @param serverPublicKey - the api's key.
   * @returns where it receives them.
   */
  private async subscribe(serverPublicKey: string): Promise<PushSubscription> {
    // It comes once the service worker is there: the first time, when it has downloaded the app.
    const current = await firstValueFrom(this.push.subscription.pipe(timeout(this.options.timeout)));
    if (current && !isSubscribedTo(current, serverPublicKey)) await this.push.unsubscribe();
    return this.push.requestSubscription({ serverPublicKey });
  }

  /**
   * Whether this browser can receive them.
   *
   * @returns whether it can. Safari on an iPhone has them only in an installed app, and says so by leaving them out.
   */
  private isSupported(): boolean {
    const page = this.document.defaultView;
    return this.push.isEnabled && page !== null && 'Notification' in page && 'PushManager' in page;
  }
}
