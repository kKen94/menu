import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { DoneMealComponent, IconComponent, LoadProblemComponent, NextMealComponent } from '@components';
import { CLOCK, addDays, dayLabelOf, romeDayOf, todayMenuOf, unratedMealsOf } from '@helpers';
import { PlanService } from '@services';

/**
 * Oggi: the meal to cook next, before anything else (S1), the last ones to say how they turned out, today's others and the
 * ones after.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:visibilitychange)': 'refresh()',
    '(window:focus)': 'refresh()',
    '(window:online)': 'refresh()',
  },
  imports: [DoneMealComponent, IconComponent, LoadProblemComponent, NextMealComponent, RouterLink],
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
  /** The plan, from yesterday on, once it is known: the answer of the day before still has today in it. */
  private readonly plan = computed(() => this.plans.days().value);
  /**
   * The meals nobody had said anything of when the page showed them: the ones of yesterday stay here once somebody does,
   * under the finger, until the page is opened again.
   */
  private readonly asked = linkedSignal<readonly string[], readonly string[]>({
    source: () => unratedMealsOf(this.plan()),
    computation: (unrated, previous) => [...new Set([...(previous?.value ?? []), ...unrated])],
  });
  /** The meals, once they are known. */
  protected readonly menu = computed(() => {
    const plan = this.plan();
    return plan && todayMenuOf(plan, this.moment(), this.asked());
  });
  /** Whether an answer is on its way. */
  protected readonly isLoading = computed(() => this.plans.days().loading);
  /** Why the meals did not load, or did not come up to date: then the ones that are there stay. */
  protected readonly problem = computed(() => this.plans.days().problem);

  constructor() {
    effect(() => {
      const yesterday = addDays(this.today(), -1);
      untracked(() => this.plans.openDays(yesterday));
    });
  }

  /** Brings the meals up to date when the page, the window or the network comes back: Claude changes the plan too. */
  protected refresh(): void {
    if (this.document.visibilityState !== 'visible') return;
    this.moment.set(this.now());
    this.plans.openDays(addDays(this.today(), -1));
  }
}
