import { DOCUMENT, DestroyRef, Injectable, computed, effect, inject, signal } from '@angular/core';
import { CONSTANTS } from '@constants';
import {
  CLOCK,
  holdAppWhile,
  isRinging,
  isToBeHeard,
  recentTimersOf,
  stepLabelOf,
  timeLeftOf,
  timerLineOf,
  timersOf,
} from '@helpers';
import type { Recipe, StepLine, Timer } from '@models';
import { PhoneTimerService } from './phone-timer.service';

/**
 * The timers of the steps (C2). The browser keeps them, because a phone closes the app when another one takes its place,
 * and the clock says how long each still has: so a page that was asleep, or closed, finds them right.
 */
@Injectable({ providedIn: 'root' })
export class TimerService {
  private readonly clock = inject(CLOCK);
  private readonly document = inject(DOCUMENT);
  private readonly phone = inject(PhoneTimerService);
  /** Now, as the timers last saw it, in milliseconds since 1970. */
  private readonly now = signal(this.clock().getTime());
  private readonly kept = signal(recentTimersOf(this.saved(), this.now()));

  /** The timers, in the order they were started. Once the iPhone's own are turned off, the app rings for them all. */
  readonly timers = computed(() =>
    this.phone.isOn() ? this.kept() : this.kept().map(timer => ({ ...timer, onPhone: false })),
  );
  /** Whether the app is to ring for one of them: for the others the iPhone does. */
  readonly hasOurs = computed(() => this.timers().some(({ onPhone }) => !onPhone));
  /** The timers as the app shows them now. */
  readonly lines = computed(() => this.timers().map(timer => timerLineOf(timer, this.now())));
  /** Whether one is to be heard: it has just ended, and nobody has stopped it. */
  readonly ringing = computed(() => this.timers().some(timer => isRinging(timer, this.now())));

  constructor() {
    const isGoing = computed(() => this.kept().some(({ pausedAt }) => pausedAt === null));
    effect(onCleanup => {
      if (!isGoing()) return;
      const tick = setInterval(() => this.now.set(this.clock().getTime()), CONSTANTS.TIMER.TICK_MS);
      onCleanup(() => clearInterval(tick));
    });
    this.followOtherPages();
    // A page that has just loaded cannot sound until somebody touches it.
    holdAppWhile(() => this.timers().some(timer => isToBeHeard(timer, this.clock().getTime())));
  }

  /**
   * Starts the timer of a step, for as long as the recipe says: the least, when it gives a range. A step has one. It
   * starts on the iPhone too, when the person wants so: then it is that one that rings.
   *
   * @param recipe - the recipe.
   * @param line - the step.
   */
  start({ id: recipeId, title: recipeTitle }: Pick<Recipe, 'id' | 'title'>, { number, step }: StepLine): void {
    const { durationSeconds: seconds, text } = step;
    const isThere = this.kept().some(timer => timer.recipeId === recipeId && timer.step === number);
    if (isThere || seconds === undefined) return;
    const id = crypto.randomUUID();
    const label = stepLabelOf(text);
    const endsAt = this.clock().getTime() + seconds * 1000;
    const onPhone = this.phone.isOn();
    this.keep([...this.kept(), { id, recipeId, recipeTitle, step: number, label, endsAt, pausedAt: null, onPhone }]);
    if (onPhone) this.phone.start(seconds);
  }

  /**
   * Gives a timer a minute more; one that has ended starts again, for a minute. From then on it rings here: the iPhone
   * does not know of it.
   *
   * @param id - the timer's id.
   */
  extend(id: string): void {
    this.change(id, (timer, now) => ({
      ...timer,
      endsAt: Math.max(timer.endsAt, timer.pausedAt ?? now) + CONSTANTS.TIMER.EXTRA_MS,
      onPhone: false,
    }));
  }

  /**
   * Pauses a timer, or has it go on from where it was. One that has ended stays as it is. As with a minute more, from
   * then on it rings here.
   *
   * @param id - the timer's id.
   */
  togglePause(id: string): void {
    this.change(id, (timer, now) => {
      if (timer.pausedAt !== null) return { ...timer, endsAt: now + timeLeftOf(timer, now), pausedAt: null };
      return timeLeftOf(timer, now) > 0 ? { ...timer, pausedAt: now, onPhone: false } : timer;
    });
  }

  /**
   * Stops a timer, for good.
   *
   * @param id - the timer's id.
   */
  stop(id: string): void {
    this.keep(this.kept().filter(timer => timer.id !== id));
  }

  /**
   * Changes a timer.
   *
   * @param id - its id.
   * @param changed - gives the timer as it is to be, from how it is and the time.
   */
  private change(id: string, changed: (timer: Timer, now: number) => Timer): void {
    const now = this.clock().getTime();
    this.keep(this.kept().map(timer => (timer.id === id ? changed(timer, now) : timer)));
  }

  /**
   * Keeps the timers, and has the browser keep them.
   *
   * @param timers - the timers.
   */
  private keep(timers: readonly Timer[]): void {
    this.now.set(this.clock().getTime());
    this.kept.set(timers);
    try {
      this.document.defaultView?.localStorage.setItem(CONSTANTS.TIMERS_STORAGE_KEY, JSON.stringify(timers));
    } catch {
      // The browser refused its storage: they hold until the app closes.
    }
  }

  /**
   * Reads what the browser kept.
   *
   * @returns the timers; none when the browser refuses its storage.
   */
  private saved(): readonly Timer[] {
    try {
      return timersOf(this.document.defaultView?.localStorage.getItem(CONSTANTS.TIMERS_STORAGE_KEY) ?? null);
    } catch {
      return [];
    }
  }

  /** Follows the app open in another window: a timer stopped there would go on here, and ring. */
  private followOtherPages(): void {
    const follow = ({ key }: StorageEvent): void => {
      if (key === CONSTANTS.TIMERS_STORAGE_KEY) this.kept.set(recentTimersOf(this.saved(), this.now()));
    };
    const page = this.document.defaultView;
    page?.addEventListener('storage', follow);
    inject(DestroyRef).onDestroy(() => page?.removeEventListener('storage', follow));
  }
}
