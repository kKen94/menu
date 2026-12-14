import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ApiStatusComponent, IconComponent, TabBarComponent, ThemeSwitchComponent } from '@components';
import { CONSTANTS } from '@constants';

/**
 * The shell around every page: the header, with the logo, the sections on a wide screen and the theme switch; the notice
 * when the api does not answer; the page; and, on a phone, the bar of the sections at the bottom.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ApiStatusComponent,
    IconComponent,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    TabBarComponent,
    ThemeSwitchComponent,
  ],
  selector: 'menu-root',
  templateUrl: './app.component.html',
})
export class AppComponent {
  /** The sections, in the order the header lists them. */
  protected readonly links = CONSTANTS.NAV_LINKS;
}
