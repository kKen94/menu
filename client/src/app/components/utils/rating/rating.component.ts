import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CONSTANTS } from '@constants';
import type { Rating } from '@models';

/** How a recipe turned out, in a word and in its color. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'chip rated', '[attr.data-rating]': 'rating()' },
  selector: 'menu-rating',
  templateUrl: './rating.component.html',
})
export class RatingComponent {
  /** How it turned out. */
  readonly rating = input.required<Rating>();

  /** The word for it. */
  protected readonly label = computed(() => CONSTANTS.RATING_LABELS[this.rating()]);
}
