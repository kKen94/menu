import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconComponent, LoadProblemComponent, NextMealComponent } from '@components';
import { CLOCK, dayLabelOf, romeDayOf, todayMenuOf } from '@helpers';
import { PlanService } from '@services';

/** Oggi: the meal to cook next, before anything else (S1), today's others and the ones after. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:visibilitychange)': 'refresh()',
    '(window:focus)': 'refresh()',
    '(window:online)': 'refresh()',
  },
  imports: [IconComponent, LoadProblemComponent, NextMealComponent, RouterLink],
  selector: 'menu-today',
  templateUrl: './today.component.html',
})
export class TodayComponent {
  private readonly document = inject(DOCUMENT);
  private readonly now = inject(CLOCK);
  private readonly plans = inject(PlanService);

  /** Now, as the page last saw it: a phone left on it overnight moves on when it comes back into view. */
  private readonly moment = signal(this.now());
  private readonly today = computed(() => romeDayOf(this.moment()));

  /** Today, in words. */
  protected readonly day = computed(() => dayLabelOf(this.today()));
  /** The meals, once they are known: yesterday's answer still has today in it. */
  protected readonly menu = computed(() => {
    const plan = this.plans.days().value;
    return plan && todayMenuOf(plan, this.moment());
  });
  /** Whether an answer is on its way. */
  protected readonly isLoading = computed(() => this.plans.days().loading);
  /** Why the meals did not load, or did not come up to date: then the ones that are there stay. */
  protected readonly problem = computed(() => this.plans.days().problem);

  constructor() {
    effect(() => {
      const today = this.today();
      untracked(() => this.plans.openDays(today));
    });
  }

  /** Brings the meals up to date when the page, the window or the network comes back: Claude changes the plan too. */
  protected refresh(): void {
    if (this.document.visibilityState !== 'visible') return;
    this.moment.set(this.now());
    this.plans.openDays(this.today());
  }
}
