import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { CONSTANTS } from '@constants';
import { IconComponent } from '../icon/icon.component';

/** The sections in a bar at the bottom of the screen, where the thumb reaches them: on a phone only. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, RouterLink, RouterLinkActive],
  selector: 'menu-tab-bar',
  templateUrl: './tab-bar.component.html',
})
export class TabBarComponent {
  /** The sections, in order. */
  protected readonly links = CONSTANTS.NAV_LINKS;
}
