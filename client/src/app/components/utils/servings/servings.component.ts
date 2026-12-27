import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { CONSTANTS } from '@constants';
import { IconComponent } from '../icon/icon.component';

/** Chooses for how many people: one more, or one fewer, at a time. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  selector: 'menu-servings',
  templateUrl: './servings.component.html',
})
export class ServingsComponent {
  /** The servings chosen. */
  readonly servings = input.required<number>();
  /** The person chooses other servings. */
  readonly servingsChange = output<number>();

  /** The fewest and the most there can be. */
  protected readonly limits = CONSTANTS.SERVINGS;

  /**
   * Asks for other servings, unless there cannot be so many, or so few.
   *
   * @param servings - how many.
   */
  protected choose(servings: number): void {
    if (servings >= this.limits.MIN && servings <= this.limits.MAX) this.servingsChange.emit(servings);
  }
}
