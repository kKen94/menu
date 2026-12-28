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
  private readonly isAnyGoing = computed(() => this.timers.lines().some(({ state }) => state !== 'ended'));
  /** Whether Home Assistant did not take the last one, though it is there: then the app rings. */
  protected readonly isHomeSilent = computed(() => this.isAnyGoing() && this.home.answer() === 'no_answer');
  /** Where the ones still going can be heard; nothing when it is everywhere, or when none is going. */
  protected readonly limit = computed(() => {
    if (!this.isAnyGoing()) return undefined;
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

  /** Gets the sound ready with any press, as long as there is a timer: the one that starts it comes here too. */
  protected unlockSound(): void {
    if (this.timers.timers().length > 0) this.chime.unlock();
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
