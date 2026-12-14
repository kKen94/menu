import { provideZonelessChangeDetection } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { ThemeSwitchComponent } from '@components';

/**
 * Renders the switch.
 *
 * @returns the rendered switch.
 */
async function render(): Promise<ComponentFixture<ThemeSwitchComponent>> {
  const fixture = TestBed.createComponent(ThemeSwitchComponent);
  await fixture.whenStable();
  return fixture;
}

/**
 * Reads which buttons are pressed.
 *
 * @param element - the switch.
 * @returns each button's name for the tests, with its `aria-pressed`.
 */
function pressed(element: HTMLElement): Record<string, string | null> {
  return Object.fromEntries(
    [...element.querySelectorAll('button')].map(button => [
      button.dataset['automation'] ?? '',
      button.getAttribute('aria-pressed'),
    ]),
  );
}

describe('Given the theme switch', () => {
  beforeEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset['theme'];
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
  });

  it('Then its three buttons are named, in a group named Tema, and Auto is pressed', async () => {
    expect.assertions(3);

    const element = (await render()).nativeElement as HTMLElement;

    expect([...element.querySelectorAll('button')].map(button => button.textContent.trim())).toEqual([
      'Auto',
      'Chiaro',
      'Scuro',
    ]);
    expect(element.querySelector('[role=group]')?.getAttribute('aria-label')).toBe('Tema');
    expect(pressed(element)).toEqual({ 'theme-auto': 'true', 'theme-light': 'false', 'theme-dark': 'false' });
  });

  it('Then pressing Scuro switches the page to dark, and Scuro alone is pressed', async () => {
    expect.assertions(2);
    const fixture = await render();
    const element = fixture.nativeElement as HTMLElement;

    element.querySelector<HTMLButtonElement>('[data-automation=theme-dark]')?.click();
    await fixture.whenStable();

    expect(document.documentElement.dataset['theme']).toBe('dark');
    expect(pressed(element)).toEqual({ 'theme-auto': 'false', 'theme-light': 'false', 'theme-dark': 'true' });
  });
});
