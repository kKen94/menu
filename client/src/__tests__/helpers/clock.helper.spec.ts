import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { CLOCK } from '@helpers';

describe('Given the clock', () => {
  it('Then by default it reads the time now', () => {
    expect.assertions(2);

    const before = Date.now();
    const now = TestBed.inject(CLOCK)();

    expect(now.getTime()).toBeGreaterThanOrEqual(before);
    expect(now.getTime()).toBeLessThanOrEqual(Date.now());
  });
});
