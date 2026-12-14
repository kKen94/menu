import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CONSTANTS } from '@constants';
import type { ThemeMode } from '@models';
import { ThemeService } from '@services';
import { IconComponent } from '../icon/icon.component';

/**
 * The three theme buttons in the header: Auto, Chiaro and Scuro. The pressed one is the theme in use. On a phone the
 * buttons show their drawing only, and the name stays for screen readers.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  selector: 'menu-theme-switch',
  templateUrl: './theme-switch.component.html',
})
export class ThemeSwitchComponent {
  private readonly theme = inject(ThemeService);

  /** The buttons, in order. */
  protected readonly options = CONSTANTS.THEME_OPTIONS;
  /** The theme in use, whose button is pressed. */
  protected readonly mode = this.theme.mode;

  /**
   * Switches the theme.
   *
   * @param mode - the theme of the button pressed.
   */
  protected select(mode: ThemeMode): void {
    this.theme.select(mode);
  }
}
