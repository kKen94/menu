import { DOCUMENT, Injectable, inject, signal } from '@angular/core';
import { CONSTANTS } from '@constants';
import type { ThemeMode } from '@models';

/**
 * The theme chosen in the header. Auto follows the system; Light and Dark override it. The choice is saved in the
 * browser and set on <html> as `data-theme`, which the stylesheet reads; on the next visit public/theme.js sets it again,
 * before the first paint.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly current = signal<ThemeMode>(this.saved());

  /** The theme in use. */
  readonly mode = this.current.asReadonly();

  constructor() {
    this.apply(this.current());
  }

  /**
   * Switches to a theme and saves the choice; Auto removes it.
   *
   * @param mode - the theme to use.
   */
  select(mode: ThemeMode): void {
    this.current.set(mode);
    this.apply(mode);
    try {
      const storage = this.document.defaultView?.localStorage;
      if (mode === 'auto') storage?.removeItem(CONSTANTS.THEME_STORAGE_KEY);
      else storage?.setItem(CONSTANTS.THEME_STORAGE_KEY, mode);
    } catch {
      // The browser refused its storage: the choice holds until the page closes.
    }
  }

  /**
   * Reads the saved choice.
   *
   * @returns the saved theme, or Auto when there is none or the browser refuses its storage.
   */
  private saved(): ThemeMode {
    try {
      const saved = this.document.defaultView?.localStorage.getItem(CONSTANTS.THEME_STORAGE_KEY);
      return saved === 'light' || saved === 'dark' ? saved : 'auto';
    } catch {
      return 'auto';
    }
  }

  /**
   * Sets the theme on <html>, where the stylesheet reads it.
   *
   * @param mode - the theme; Auto removes `data-theme`, so the page follows the system.
   */
  private apply(mode: ThemeMode): void {
    const { dataset } = this.document.documentElement;
    if (mode === 'auto') delete dataset['theme'];
    else dataset['theme'] = mode;
  }
}
