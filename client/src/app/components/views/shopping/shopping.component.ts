import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Spesa: what to buy for the week. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'menu-shopping',
  templateUrl: './shopping.component.html',
})
export class ShoppingComponent {}
