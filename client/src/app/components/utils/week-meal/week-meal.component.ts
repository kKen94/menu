import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { MealCard } from '@models';
import { IconComponent } from '../icon/icon.component';
import { RatingComponent } from '../rating/rating.component';

/**
 * A meal of the week: what it is, with the ways to open its recipes, to change it and to move it. While something looks
 * for its place, the whole meal is a button, which is that place.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'grid' },
  imports: [IconComponent, RatingComponent, RouterLink],
  selector: 'menu-week-meal',
  templateUrl: './week-meal.component.html',
})
export class WeekMealComponent {
  /** The meal. */
  readonly meal = input.required<MealCard>();
  /** Whether its day is today. */
  readonly isToday = input(false);
  /** Whether its day is over: then it says what there was and how it turned out, and nothing moves. */
  readonly isPast = input(false);
  /** Whether it is the one being moved. */
  readonly isPicked = input(false);
  /** Whether something is looking for its place, and this can be it. */
  readonly isTarget = input(false);

  /** The person wants to move it, or has changed their mind. */
  readonly move = output();
  /** The person has chosen it, as the place of what is looking for one. */
  readonly choose = output();

  /** What the address of its recipes says of it: a day that is over is the one they were made. */
  protected readonly params = computed(() => ({
    porzioni: this.meal().servings,
    giorno: this.isPast() ? this.meal().day : undefined,
  }));
}
