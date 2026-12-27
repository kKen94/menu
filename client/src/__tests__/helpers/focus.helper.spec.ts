import {
  EnvironmentInjector,
  createEnvironmentInjector,
  provideZonelessChangeDetection,
  runInInjectionContext,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { placeKeeper } from '@helpers';
import { find } from '../support/render';

describe('Given the keyboard on a button that is about to go', () => {
  let page: EnvironmentInjector;

  /**
   * Keeps the keyboard's place, as a page does.
   *
   * @param selector - the part of the page that held the button.
   */
  const keep = (selector: string): void => {
    runInInjectionContext(page, () => placeKeeper(() => document.querySelector<HTMLElement>(selector) ?? undefined))();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    page = createEnvironmentInjector([], TestBed.inject(EnvironmentInjector));
    document.body.innerHTML = '<div tabindex="-1"><button id="gone"></button></div><button id="other"></button>';
    find(document.body, '#gone').focus();
  });

  it('Then once the page is drawn without the button, what held it takes the place', () => {
    expect.assertions(2);

    keep('div');

    expect(document.activeElement?.id).toBe('gone');

    find(document.body, '#gone').remove();
    TestBed.tick();

    expect(document.activeElement).toBe(find(document.body, 'div'));
  });

  it('Then a person who has moved on stays there', () => {
    expect.assertions(1);

    keep('div');
    find(document.body, '#other').focus();
    find(document.body, '#gone').remove();
    TestBed.tick();

    expect(document.activeElement?.id).toBe('other');
  });

  it('Then with that part of the page gone too, nothing happens', () => {
    expect.assertions(1);

    keep('section');
    find(document.body, '#gone').remove();
    TestBed.tick();

    expect(document.activeElement).toBe(document.body);
  });

  it('Then a page left meanwhile has no place to keep', () => {
    expect.assertions(2);
    const keepLater = runInInjectionContext(page, () => placeKeeper(() => find(document.body, 'div')));
    find(document.body, '#gone').remove();
    page.destroy();

    expect(keepLater).not.toThrow();

    TestBed.tick();

    expect(document.activeElement).toBe(document.body);
  });
});
