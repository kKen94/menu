import { ChangeDetectionStrategy, Component, ElementRef, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { placeKeeper } from '@helpers';
import { AlarmService, ChimeService, HomeService, NotificationService, TimerService } from '@services';
import { IconComponent } from '../icon/icon.component';

/**
 * The timers, in front of every page (C2): how long each still has, and what can be done with it. Under them, where a
 * timer can be heard when it is not everywhere (C3).
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'outline-none',
    tabindex: '-1',
    '(document:click)': 'unlockSound()',
    '(window:online)': 'alarms.send()',
  },
  imports: [IconComponent, RouterLink],
  selector: 'menu-timer-dock',
  templateUrl: './timer-dock.component.html',
})
export class TimerDockComponent {
  protected readonly alarms = inject(AlarmService);
  protected readonly notifications = inject(NotificationService);
  protected readonly timers = inject(TimerService);
  private readonly chime = inject(ChimeService);
  private readonly home = inject(HomeService);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly keepPlace = placeKeeper(() => this.element);

  /** What a screen reader says when one ends. */
  protected readonly ended = computed(() =>
    this.timers
      .lines()
      .filter(({ state }) => state === 'ended')
      .map(({ label }) => `Timer finito: ${label}`)
      .join('. '),
  );
  /** Whether one is going that rings from here: for the others it is the iPhone that does. */
  private readonly isAnyToRing = computed(() =>
    this.timers.lines().some(({ state, onPhone }) => state !== 'ended' && !onPhone),
  );
  /** Whether Home Assistant did not take the last one, though it is there: then the app rings. */
  protected readonly isHomeSilent = computed(() => this.isAnyToRing() && this.home.answer() === 'no_answer');
  /** Where the ones still to ring can be heard; nothing when it is everywhere, or when there is none. */
  protected readonly limit = computed(() => {
    if (!this.isAnyToRing()) return undefined;
    if (this.home.answer() === 'taken') return this.alarms.unknown() && 'failed';
    const state = this.notifications.state();
    if (state === 'on') return this.alarms.problem() && 'failed';
    return state;
  });

  /** Asks for the notifications: the button that asks goes away with the press. */
  protected allow(): void {
    void this.notifications.allow();
    this.keepPlace();
  }

  /** Gets the sound ready with any press, as long as there is a timer of ours: the one that starts it comes here too. */
  protected unlockSound(): void {
    if (this.timers.hasOurs()) this.chime.unlock();
  }

  /**
   * Stops a timer: its button goes away with it.
   *
   * @param id - the timer's id.
   */
  protected stop(id: string): void {
    this.timers.stop(id);
    this.keepPlace();
  }
}
