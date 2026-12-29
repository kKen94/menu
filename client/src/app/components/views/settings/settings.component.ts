import {
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { HomeConnectionComponent, IconComponent, LoadProblemComponent, SwitchComponent } from '@components';
import { CONSTANTS } from '@constants';
import { PAGE_RELEASE, placeKeeper } from '@helpers';
import type { LoadProblem } from '@models';
import { AlarmService, HomeService, NotificationService, PhoneTimerService, ScreenService } from '@services';

/**
 * Impostazioni: whether the screen stays on with a recipe open, whether the timers start on the iPhone too, how they
 * ring with the app closed, and a trial of them. What is of this device alone is kept by its browser; Home Assistant is
 * the same for all.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HomeConnectionComponent, IconComponent, LoadProblemComponent, SwitchComponent],
  selector: 'menu-settings',
  templateUrl: './settings.component.html',
})
export class SettingsComponent {
  protected readonly notifications = inject(NotificationService);
  protected readonly phone = inject(PhoneTimerService);
  protected readonly screen = inject(ScreenService);
  private readonly alarms = inject(AlarmService);
  private readonly homes = inject(HomeService);
  private readonly alerts = viewChild.required<ElementRef<HTMLElement>>('alerts');
  private readonly keepPlace = placeKeeper(() => this.alerts().nativeElement);

  /** How the shortcut that starts the iPhone's own timers is made. */
  protected readonly phoneGuide = CONSTANTS.PHONE_TIMER.GUIDE_URL;
  /** The release of the app, in short. */
  protected readonly release = inject(PAGE_RELEASE)?.slice(0, 7);
  /** Whether something rings with the app closed: without it there is nothing to try. */
  protected readonly canTry = computed(
    () => this.notifications.state() === 'on' || this.homes.home().value?.connected === true,
  );
  /** Whether the trial is being started. */
  protected readonly isStarting = signal(false);
  /** Whether it has started. */
  protected readonly isStarted = signal(false);
  /** Why it did not. */
  protected readonly trialProblem = signal<LoadProblem | undefined>(undefined);
  /** What rings when it ends. */
  protected readonly ringer = computed(() => {
    if (this.homes.answer() === 'taken') return 'home';
    return this.notifications.state() === 'on' ? 'app' : 'nobody';
  });
  /** Whether Home Assistant is there, and did not take it. */
  protected readonly isHomeSilent = computed(() => this.homes.answer() === 'no_answer');

  /** Asks for the notifications: the button that asks goes away with the press. */
  protected allow(): void {
    void this.notifications.allow();
    this.keepPlace();
  }

  /** Tells the api again where to send them. */
  protected register(): void {
    void this.notifications.register();
  }

  /** Starts a timer on the iPhone alone, which ends in a few seconds: the person sees whether the shortcut works. */
  protected tryPhone(): void {
    this.phone.start(CONSTANTS.PHONE_TIMER.TRIAL_SECONDS);
  }

  /** Starts a timer that ends in a few seconds. */
  protected async tryOut(): Promise<void> {
    if (this.isStarting()) return;
    this.isStarting.set(true);
    this.isStarted.set(false);
    const problem = await this.alarms.tryOut();
    this.trialProblem.set(problem);
    this.isStarted.set(!problem);
    this.isStarting.set(false);
  }
}
