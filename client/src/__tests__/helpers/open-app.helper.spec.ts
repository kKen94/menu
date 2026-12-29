import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { OPEN_APP } from '@helpers';

describe('Given the address of another app', () => {
  it('Then the page goes there, and the phone opens the app', () => {
    expect.assertions(1);
    const assign = vi.fn<(address: string) => void>();
    TestBed.configureTestingModule({
      providers: [{ provide: DOCUMENT, useValue: { defaultView: { location: { assign } } } }],
    });

    TestBed.inject(OPEN_APP)('shortcuts://run-shortcut');

    expect(assign).toHaveBeenCalledExactlyOnceWith('shortcuts://run-shortcut');
  });
});
