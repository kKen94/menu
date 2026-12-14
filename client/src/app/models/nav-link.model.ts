import type { IconName } from './icon-name.type';

/** A section of the app, as the header and the bar at the bottom link it. */
export interface NavLink {
  /** The page's path, such as `/oggi`. */
  path: string;
  /** Its name, in the link. */
  label: string;
  /** Its drawing, in the bar at the bottom. */
  icon: IconName;
}
