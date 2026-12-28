import { DOCUMENT, DestroyRef, Injectable, computed, effect, inject, signal } from '@angular/core';
import { CONSTANTS } from '@constants';

/**
 * Keeps the screen on while a recipe is open (C3, ADR 0025), when the person asks for it in the settings: with the hands
 * in the dough, a phone that locks itself is a nuisance. It is off until then, since it uses the battery.
 *
 * The browser lets go of the screen when the app is no longer in front, and Safari does not hold it before the page has
 * been touched: so it is asked for again when the app comes back, and with each press until it holds.
 */
@Injectable({ providedIn: 'root' })
export class ScreenService {
  private readonly document = inject(DOCUMENT);
  private readonly wanted = signal(this.saved());
  /** How many of the pages open want it on. */
  private readonly pages = signal(0);
  private readonly isNeeded = computed(() => this.wanted() && this.pages() > 0);
  /** The last hold on the screen, which says when the browser has let go of it. */
  private lock: WakeLockSentinel | undefined;
  private isAsking = false;

  /** Whether the browser can keep it on. */
  readonly canStayOn = 'wakeLock' in this.document.defaultView!.navigator;
  /** Whether the person wants it on. */
  readonly staysOn = this.wanted.asReadonly();

  constructor() {
    effect(onCleanup => {
      if (!this.isNeeded()) return;
      const ask = (): void => void this.hold();
      const moments = ['click', 'visibilitychange'];
      for (const moment of moments) this.document.addEventListener(moment, ask);
      ask();
      onCleanup(() => {
        for (const moment of moments) this.document.removeEventListener(moment, ask);
        void this.lock?.release();
      });
    });
  }

  /**
   * Chooses whether it stays on, and has the browser remember it.
   *
   * @param staysOn - whether it does.
   */
  keepOn(staysOn: boolean): void {
    this.wanted.set(staysOn);
    try {
      const storage = this.document.defaultView?.localStorage;
      if (staysOn) storage?.setItem(CONSTANTS.SCREEN_STORAGE_KEY, 'on');
      else storage?.removeItem(CONSTANTS.SCREEN_STORAGE_KEY);
    } catch {
      // The browser refused its storage: the choice holds until the app closes.
    }
  }

  /** Keeps it on for as long as the page that calls this is open. Call it where `inject()` works. */
  keepOnHere(): void {
    this.pages.update(pages => pages + 1);
    inject(DestroyRef).onDestroy(() => this.pages.update(pages => pages - 1));
  }

  /** Has the browser hold the screen on, unless it already does, or the app is not in front. */
  private async hold(): Promise<void> {
    if (this.lock?.released === false || this.isAsking || this.document.hidden) return;
    this.isAsking = true;
    try {
      this.lock = await this.document.defaultView!.navigator.wakeLock.request('screen');
      // The page may have been left meanwhile.
      if (!this.isNeeded()) await this.lock.release();
    } catch {
      // No press yet, or a low battery: the next press asks again.
    } finally {
      this.isAsking = false;
    }
  }

  /**
   * Reads what the browser kept.
   *
   * @returns whether the person wants it on; not when the browser refuses its storage.
   */
  private saved(): boolean {
    try {
      return this.document.defaultView?.localStorage.getItem(CONSTANTS.SCREEN_STORAGE_KEY) === 'on';
    } catch {
      return false;
    }
  }
}
