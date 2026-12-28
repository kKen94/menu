import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { IconComponent, TabBarComponent, ThemeSwitchComponent, TimerDockComponent } from '@components';
import { CONSTANTS } from '@constants';

/**
 * The shell around every page: the header, with the logo, the sections on a wide screen, the theme switch and the way to
 * the settings; the page; the timers, when there are some; and, on a phone, the bar of the sections at the bottom.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-h-dvh flex-col' },
  imports: [
    IconComponent,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    TabBarComponent,
    ThemeSwitchComponent,
    TimerDockComponent,
  ],
  selector: 'menu-root',
  templateUrl: './app.component.html',
})
export class AppComponent {
  /** The sections, in the order the header lists them. */
  protected readonly links = CONSTANTS.NAV_LINKS;
}
