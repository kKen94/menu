import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CONSTANTS } from '@constants';
import { ThemeService } from '@services';

const root = (): HTMLElement => document.documentElement;

describe('Given the theme service', () => {
  beforeEach(() => {
    localStorage.clear();
    delete root().dataset['theme'];
  });

  describe('When nothing was chosen before', () => {
    it('Then it follows the system, with nothing set on <html>', () => {
      expect.assertions(2);

      const theme = TestBed.inject(ThemeService);

      expect(theme.mode()).toBe('auto');
      expect(root().dataset['theme']).toBeUndefined();
    });
  });

  describe('When a theme was chosen on an earlier visit', () => {
    it('Then it starts with it, and sets it on <html>', () => {
      expect.assertions(2);
      localStorage.setItem(CONSTANTS.THEME_STORAGE_KEY, 'dark');

      const theme = TestBed.inject(ThemeService);

      expect(theme.mode()).toBe('dark');
      expect(root().dataset['theme']).toBe('dark');
    });

    it('Then a value it does not know counts as no choice', () => {
      expect.assertions(1);
      localStorage.setItem(CONSTANTS.THEME_STORAGE_KEY, 'blue');

      expect(TestBed.inject(ThemeService).mode()).toBe('auto');
    });
  });

  describe('When a theme is chosen', () => {
    it('Then Light and Dark are set on <html> and saved', () => {
      expect.assertions(4);
      const theme = TestBed.inject(ThemeService);

      theme.select('light');

      expect(theme.mode()).toBe('light');
      expect(root().dataset['theme']).toBe('light');
      expect(localStorage.getItem(CONSTANTS.THEME_STORAGE_KEY)).toBe('light');

      theme.select('dark');

      expect(localStorage.getItem(CONSTANTS.THEME_STORAGE_KEY)).toBe('dark');
    });

    it('Then Auto removes the choice from <html> and from the browser', () => {
      expect.assertions(3);
      localStorage.setItem(CONSTANTS.THEME_STORAGE_KEY, 'dark');
      const theme = TestBed.inject(ThemeService);

      theme.select('auto');

      expect(theme.mode()).toBe('auto');
      expect(root().dataset['theme']).toBeUndefined();
      expect(localStorage.getItem(CONSTANTS.THEME_STORAGE_KEY)).toBeNull();
    });
  });

  describe('When the browser refuses its storage', () => {
    it('Then the page follows the system', () => {
      expect.assertions(1);
      vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
        throw new DOMException('The storage is off.', 'SecurityError');
      });

      expect(TestBed.inject(ThemeService).mode()).toBe('auto');
    });

    it('Then a choice still holds until the page closes', () => {
      expect.assertions(2);
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new DOMException('The storage is full.', 'QuotaExceededError');
      });
      const theme = TestBed.inject(ThemeService);

      theme.select('dark');

      expect(theme.mode()).toBe('dark');
      expect(root().dataset['theme']).toBe('dark');
    });
  });
});
