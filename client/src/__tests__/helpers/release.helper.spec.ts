import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PAGE_RELEASE, RESTART, startAgain } from '@helpers';

describe('Given the release a page was built as', () => {
  it.each([
    ['the one index.html says', '<meta name="release" content="a1b2c3d" />', 'a1b2c3d'],
    ['nothing, when it says none', '', undefined],
  ])('Then it is %s', (_which, head, expected) => {
    expect.assertions(1);
    const page = new DOMParser().parseFromString(`<head>${head}</head>`, 'text/html');
    TestBed.configureTestingModule({ providers: [{ provide: DOCUMENT, useValue: page }] });

    expect(TestBed.inject(PAGE_RELEASE)).toBe(expected);
  });

  it('Then a page that is in no window has not started again', () => {
    expect.assertions(1);
    const page = new DOMParser().parseFromString('', 'text/html');
    TestBed.configureTestingModule({ providers: [{ provide: DOCUMENT, useValue: page }] });

    expect(TestBed.inject(RESTART)).toBeUndefined();
  });
});

describe('Given an app that starts again on another release', () => {
  const reload = vi.fn<() => void>();

  afterEach(() => {
    history.replaceState(null, '');
  });

  it('Then what it wrote down before is there once, and the rest of the state stays', () => {
    expect.assertions(4);
    history.replaceState({ navigationId: 3 }, '');

    startAgain({ history, location: { reload } }, { release: 'a1b2c3d', top: 640 });

    expect(reload).toHaveBeenCalledExactlyOnceWith();
    expect(TestBed.inject(RESTART)).toEqual({ release: 'a1b2c3d', top: 640 });
    expect(history.state).toEqual({ navigationId: 3 });

    TestBed.resetTestingModule();

    expect(TestBed.inject(RESTART), 'the next time it is the person who loads the page').toBeUndefined();
  });

  it('Then an app that somebody opened finds nothing', () => {
    expect.assertions(1);

    expect(TestBed.inject(RESTART)).toBeUndefined();
  });
});
