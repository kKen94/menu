import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Settimana: the week's menu. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'menu-week',
  templateUrl: './week.component.html',
})
export class WeekComponent {}
