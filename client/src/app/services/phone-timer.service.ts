import { DOCUMENT, Injectable, computed, inject } from '@angular/core';
import { CONSTANTS } from '@constants';
import { OPEN_APP, deviceChoiceAt, phoneTimerLinkOf } from '@helpers';

/**
 * The timers of the iPhone's own Clock (C6, ADR 0029), which it shows on the Lock Screen and in the Dynamic Island. A page
 * cannot start one, and a shortcut can: the app opens it, with the seconds. The timers of the steps start there too when
 * the person asks for it in the settings, on each device: not before, since another app comes in front.
 */
@Injectable({ providedIn: 'root' })
export class PhoneTimerService {
  private readonly choice = deviceChoiceAt(CONSTANTS.PHONE_TIMER.STORAGE_KEY);
  private readonly open = inject(OPEN_APP);

  /** Whether the app is on an iPhone, or an iPad: their browsers alone say if it is open from the Home Screen. */
  readonly canStart = 'standalone' in inject(DOCUMENT).defaultView!.navigator;
  /** Whether the timers of the steps start there too. */
  readonly isOn = computed(() => this.canStart && this.choice.isOn());

  /**
   * Chooses whether they do, and has the browser remember it.
   *
   * @param isOn - whether they do.
   */
  turn(isOn: boolean): void {
    this.choice.turn(isOn);
  }

  /**
   * Starts one. Nothing says whether it has started: the person sees it. Call it in the handler of a press, or the phone
   * may not open another app.
   *
   * @param seconds - how long it lasts.
   */
  start(seconds: number): void {
    this.open(phoneTimerLinkOf(seconds));
  }
}
