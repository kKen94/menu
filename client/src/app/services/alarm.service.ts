import { DOCUMENT, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AlarmController } from '@api';
import { CONSTANTS } from '@constants';
import { CLOCK, alarmChangeOf, alarmOf, knownAlarmsOf, loadProblemOf, stillToRingOf } from '@helpers';
import type { AlarmChange, LoadProblem } from '@models';
import { HomeService } from './home.service';
import { NotificationService } from './notification.service';
import { TimerService } from './timer.service';

/**
 * Has the api ring when a timer ends (C3, ADR 0022): a phone that is locked runs no page, and a notification reaches it,
 * or Home Assistant does (ADR 0024). The alarms of the api follow the timers: whatever changes in one goes out, and what
 * does not get through tries again.
 */
@Injectable({ providedIn: 'root' })
export class AlarmService {
  private readonly api = inject(AlarmController);
  private readonly clock = inject(CLOCK);
  private readonly document = inject(DOCUMENT);
  private readonly home = inject(HomeService);
  private readonly notifications = inject(NotificationService);
  private readonly timers = inject(TimerService);
  private readonly options = { timeout: CONSTANTS.ALARM.TIMEOUT_MS };
  private readonly failure = signal<LoadProblem | undefined>(undefined);
  /** When each alarm of the api rings, by the timer's id, in milliseconds since 1970: as far as the app knows. */
  private known = this.saved();
  private isSending = false;
  /** The id of the last trial, which may still have to ring. */
  private trialId?: string;

  /** Why the api does not know everything of the timers; nothing once it does. */
  readonly unknown = this.failure.asReadonly();
  /** Why the api would not ring for a timer, or not on this device; nothing once it knows everything. */
  readonly problem = computed(() => this.failure() ?? this.notifications.problem());

  constructor() {
    effect(() => {
      this.timers.timers();
      untracked(() => this.send());
    });
    effect(onCleanup => {
      if (!this.problem()) return;
      const again = setInterval(() => this.send(), CONSTANTS.ALARM.RETRY_MS);
      onCleanup(() => clearInterval(again));
    });
  }

  /** Tells the api what it does not know yet. */
  send(): void {
    if (this.timers.timers().length > 0) void this.notifications.register();
    if (!this.isSending) void this.sendAll();
  }

  /**
   * Has the api ring in a few seconds, for the person to see what the phone does. A trial has an id of its own, as
   * every timer: Home Assistant names its countdown after it, and under the name of one that is over it may show none.
   * One that has not rung yet is taken away first.
   *
   * @returns why it will not, or nothing when it will.
   */
  async tryOut(): Promise<LoadProblem | undefined> {
    await this.notifications.register();
    try {
      if (this.trialId) await firstValueFrom(this.api.cancel(this.trialId, this.options));
      this.trialId = crypto.randomUUID();
      const { home } = await firstValueFrom(this.api.set(this.trialId, CONSTANTS.ALARM.TRIAL, this.options));
      this.home.hear(home);
      return undefined;
    } catch (error) {
      return loadProblemOf(error);
    }
  }

  /** Sends the changes, one at a time: the ones that come meanwhile go out too. */
  private async sendAll(): Promise<void> {
    this.isSending = true;
    try {
      for (let change = this.next(); change; change = this.next()) await this.sendOne(change);
      this.failure.set(undefined);
    } catch (error) {
      this.failure.set(loadProblemOf(error));
    } finally {
      this.isSending = false;
    }
  }

  /**
   * @returns the next thing the api is to know, if there is one.
   */
  private next(): AlarmChange | undefined {
    return alarmChangeOf(this.timers.timers(), this.known, this.clock().getTime());
  }

  /**
   * Sets an alarm, or takes it away, and remembers it.
   *
   * @param change - the timer.
   */
  private async sendOne({ id, timer }: AlarmChange): Promise<void> {
    const { [id]: _before, ...others } = this.known;
    if (timer) {
      const alarm = alarmOf(timer, this.clock().getTime());
      this.home.hear((await firstValueFrom(this.api.set(id, alarm, this.options))).home);
    } else await firstValueFrom(this.api.cancel(id, this.options));
    this.known = stillToRingOf(timer ? { ...others, [id]: timer.endsAt } : others, this.clock().getTime());
    try {
      this.document.defaultView?.localStorage.setItem(CONSTANTS.ALARMS_STORAGE_KEY, JSON.stringify(this.known));
    } catch {
      // The browser refused its storage: after the app closes, they are set again.
    }
  }

  /**
   * Reads what the browser kept.
   *
   * @returns when each alarm of the api rings; nothing when the browser refuses its storage.
   */
  private saved(): Readonly<Record<string, number>> {
    try {
      return knownAlarmsOf(this.document.defaultView?.localStorage.getItem(CONSTANTS.ALARMS_STORAGE_KEY) ?? null);
    } catch {
      return {};
    }
  }
}
