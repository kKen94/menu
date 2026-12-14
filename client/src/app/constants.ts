import type { NavLink, ThemeOption } from '@models';

/**
 * The client's fixed values: the same on every device. Every fixed value is here, even one that a single file reads, so
 * each file holds one kind of thing: the architecture spec fails on a fixed value declared anywhere else.
 */
export const CONSTANTS = {
  /** Where the chosen theme is saved in the browser; public/theme.js reads the same key before the first paint. */
  THEME_STORAGE_KEY: 'menu.theme',
  /** The menu's days are Rome's, wherever the phone is (ADR 0014). */
  TIME_ZONE: 'Europe/Rome',
  /** The language the pages are written in. */
  LOCALE: 'it-IT',
  /** The sections: in the header on a wide screen, in the bar at the bottom on a phone. */
  NAV_LINKS: [
    { path: '/oggi', label: 'Oggi', icon: 'sun' },
    { path: '/settimana', label: 'Settimana', icon: 'calendar' },
    { path: '/spesa', label: 'Spesa', icon: 'basket' },
    { path: '/ricette', label: 'Ricette', icon: 'book' },
  ] satisfies readonly NavLink[],
  /** The choices of the theme switch, in its order: Auto follows the system. */
  THEME_OPTIONS: [
    { mode: 'auto', label: 'Auto', icon: 'auto' },
    { mode: 'light', label: 'Chiaro', icon: 'sun' },
    { mode: 'dark', label: 'Scuro', icon: 'moon' },
  ] satisfies readonly ThemeOption[],
} as const;
