import { ChangeDetectionStrategy, Component, booleanAttribute, input, output } from '@angular/core';
import type { ShoppingRow } from '@models';
import { IconComponent } from '../icon/icon.component';

/** Some things on the shopping list, one button each: pressed when it is taken or, at home, when it is missing. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  selector: 'menu-shopping-rows',
  templateUrl: './shopping-rows.component.html',
})
export class ShoppingRowsComponent {
  /** The things. */
  readonly rows = input.required<readonly ShoppingRow[]>();
  /** Whether they are the ones usually at home. */
  readonly atHome = input(false, { transform: booleanAttribute });
  /** The person presses one. */
  readonly choose = output<ShoppingRow>();
}
