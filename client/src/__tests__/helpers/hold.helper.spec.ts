import { EnvironmentInjector, createEnvironmentInjector, runInInjectionContext } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { HOLDS, holdAppWhile } from '@helpers';
import { isAppHeld } from '../support/holds';

describe('Given something the app would lose if it started again', () => {
  it('Then it holds the app only while it says so', () => {
    expect.assertions(3);
    let isGoing = false;
    TestBed.runInInjectionContext(() => holdAppWhile(() => isGoing));

    expect(isAppHeld()).toBe(false);

    isGoing = true;

    expect(isAppHeld()).toBe(true);

    isGoing = false;

    expect(isAppHeld()).toBe(false);
  });

  it('Then it goes with the page it is on, and leaves the others', () => {
    expect.assertions(2);
    const page = createEnvironmentInjector([], TestBed.inject(EnvironmentInjector));
    TestBed.runInInjectionContext(() => holdAppWhile(() => false));
    runInInjectionContext(page, () => holdAppWhile(() => true));

    expect(isAppHeld()).toBe(true);

    page.destroy();

    expect([...TestBed.inject(HOLDS)].map(isGoing => isGoing())).toEqual([false]);
  });
});
