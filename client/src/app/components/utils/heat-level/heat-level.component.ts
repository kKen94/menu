import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { CONSTANTS } from '@constants';

/** How high the hob goes for a step, as bars and as a number, and the level to go to halfway when there is one. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex items-center gap-2 text-[15px]' },
  selector: 'menu-heat-level',
  templateUrl: './heat-level.component.html',
})
export class HeatLevelComponent {
  /** The level to start from. */
  readonly level = input.required<number>();
  /** The level to go to, when it changes halfway. */
  readonly after = input<number>();

  /** The levels of the hob: a bar each. */
  protected readonly levels = CONSTANTS.HEAT_LEVELS;
}
