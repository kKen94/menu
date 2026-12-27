import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CONSTANTS } from '@constants';
import type { TodayMeal } from '@models';
import { OutcomeFormComponent } from '../outcome-form/outcome-form.component';

/** A meal that is over, with a press to say how its main dish turned out; the words go in the recipe's page. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  imports: [OutcomeFormComponent, RouterLink],
  selector: 'menu-done-meal',
  templateUrl: './done-meal.component.html',
})
export class DoneMealComponent {
  /** The meal. */
  readonly meal = input.required<TodayMeal>();

  /** What the address of a recipe says of the meal it is opened from. */
  protected readonly params = computed(() => ({ porzioni: this.meal().servings, giorno: this.meal().day }));
  /** How the address of a recipe ends to open on how it turned out. */
  protected readonly anchor = CONSTANTS.OUTCOMES_ANCHOR;
}
