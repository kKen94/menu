import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { IconComponent, TabBarComponent, ThemeSwitchComponent } from '@components';
import { CONSTANTS } from '@constants';

/**
 * The shell around every page: the header, with the logo, the sections on a wide screen and the theme switch; the page;
 * and, on a phone, the bar of the sections at the bottom.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, RouterLink, RouterLinkActive, RouterOutlet, TabBarComponent, ThemeSwitchComponent],
  selector: 'menu-root',
  templateUrl: './app.component.html',
})
export class AppComponent {
  /** The sections, in the order the header lists them. */
  protected readonly links = CONSTANTS.NAV_LINKS;
}
