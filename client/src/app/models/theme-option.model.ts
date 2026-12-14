import type { IconName } from './icon-name.type';
import type { ThemeMode } from './theme-mode.type';

/** One choice of the theme switch. */
export interface ThemeOption {
  /** The theme it chooses. */
  mode: ThemeMode;
  /** Its name, on the button. */
  label: string;
  /** Its drawing, on the button. */
  icon: IconName;
}
