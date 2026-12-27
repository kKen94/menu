import { DOCUMENT, provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NavigationEnd, NavigationStart, Router, type Event as RouterEvent } from '@angular/router';
import { SwUpdate } from '@angular/service-worker';
import { Subject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONSTANTS } from '@constants';
import { API_RELEASE, HOLDS, PAGE_RELEASE, RESTART } from '@helpers';
import type { Restart } from '@models';
import { ReleaseService } from '@services';

describe('Given the app, built as one release', () => {
  const reload = vi.fn<() => void>();
  const replaceState = vi.fn<History['replaceState']>();
  const checkForUpdate = vi.fn<() => Promise<boolean>>();
  const querySelector = vi.fn<(selector: string) => object | null>();
  const release = signal<string | undefined>(undefined);
  const currentNavigation = signal<{ trigger: string } | null>(null);
  let events: Subject<RouterEvent>;
  let page: EventTarget & { hidden: boolean; activeElement: Element | null };

  /** Lets the service follow what has just happened, the download of another release included. */
  const settle = async (): Promise<void> => {
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(0);
  };

  /**
   * Opens the app, on Oggi.
   *
   * @param restart - what it wrote down before it started again; nothing when somebody opens it.
   * @param ours - the release of the page.
   */
  const open = async (restart?: Restart, ours: string | undefined = 'old'): Promise<void> => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        { provide: SwUpdate, useValue: { checkForUpdate } },
        { provide: DOCUMENT, useValue: page },
        { provide: Router, useValue: { events, currentNavigation } },
        { provide: PAGE_RELEASE, useValue: ours },
        { provide: API_RELEASE, useValue: release },
        { provide: RESTART, useValue: restart },
      ],
    });
    TestBed.inject(ReleaseService);
    goTo('/oggi');
    await settle();
  };

  /**
   * Opens another page of the app.
   *
   * @param url - its address.
   * @param trigger - what led there.
   */
  const goTo = (url: string, trigger = 'imperative'): void => {
    currentNavigation.set({ trigger });
    events.next(new NavigationStart(1, url));
    events.next(new NavigationEnd(1, url, url));
    currentNavigation.set(null);
  };

  /**
   * The api answers the page, from the release it runs.
   *
   * @param runs - the release.
   */
  const answer = async (runs: string): Promise<void> => {
    release.set(runs);
    await settle();
  };

  /** The api answers from another release, while the person is using the app: it is downloaded, and nothing happens. */
  const releaseInUse = async (): Promise<void> => {
    page.dispatchEvent(new Event('pointerdown'));
    await answer('new');
  };

  /** The person leaves the app for another one, and comes back: their page is asking the api for what may have changed. */
  const leaveAndComeBack = async (): Promise<void> => {
    for (const hidden of [true, false]) {
      page.hidden = hidden;
      page.dispatchEvent(new Event('visibilitychange'));
      await settle();
    }
  };

  beforeEach(() => {
    vi.useFakeTimers();
    checkForUpdate.mockReset().mockResolvedValue(true);
    querySelector.mockReset().mockReturnValue(null);
    reload.mockReset();
    release.set(undefined);
    events = new Subject();
    page = Object.assign(new EventTarget(), {
      hidden: false,
      activeElement: null,
      querySelector,
      defaultView: { scrollY: 640, history: { state: { navigationId: 3 }, replaceState }, location: { reload } },
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('Then it stays as it is while the api runs the same one, or has not answered yet', async () => {
    expect.assertions(2);
    await open();

    await answer('old');
    await leaveAndComeBack();
    goTo('/spesa');
    await answer('old');

    expect(checkForUpdate).not.toHaveBeenCalled();
    expect(reload).not.toHaveBeenCalled();
  });

  describe('When the api answers from another one before the person touches anything', () => {
    it('Then it downloads it, and only then starts again at the same height', async () => {
      expect.assertions(4);
      let arrive = (_isThere: boolean): void => undefined;
      checkForUpdate.mockReturnValue(new Promise(resolve => (arrive = resolve)));
      await open();

      await answer('new');

      expect(checkForUpdate).toHaveBeenCalledExactlyOnceWith();
      expect(reload).not.toHaveBeenCalled();

      arrive(true);
      await settle();

      expect(replaceState).toHaveBeenLastCalledWith({ navigationId: 3, restart: { release: 'new', top: 640 } }, '');
      expect(reload).toHaveBeenCalledExactlyOnceWith();
    });

    it('Then it starts again even when the download fails, as in a browser with no service worker', async () => {
      expect.assertions(1);
      checkForUpdate.mockRejectedValue(new Error('No service worker.'));
      await open();

      await answer('new');

      expect(reload).toHaveBeenCalledExactlyOnceWith();
    });

    it('Then it does not wait for a download that never ends', async () => {
      expect.assertions(2);
      checkForUpdate.mockReturnValue(new Promise(() => undefined));
      await open();
      await answer('new');

      await vi.advanceTimersByTimeAsync(CONSTANTS.RESTART.DOWNLOAD_TIMEOUT_MS - 1);

      expect(reload).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(1);

      expect(reload).toHaveBeenCalledExactlyOnceWith();
    });

    it('Then an api that goes back to the release of the page stops it', async () => {
      expect.assertions(1);
      let arrive = (_isThere: boolean): void => undefined;
      checkForUpdate.mockReturnValue(new Promise(resolve => (arrive = resolve)));
      await open();
      await answer('new');

      release.set('old');
      arrive(true);
      await settle();

      expect(reload).not.toHaveBeenCalled();
    });
  });

  describe('When the person is already using it', () => {
    it.each(['pointerdown', 'wheel', 'keydown'])('Then after a %s it goes on as it is', async type => {
      expect.assertions(2);
      await open();
      page.dispatchEvent(new Event(type));

      await answer('new');

      expect(checkForUpdate).toHaveBeenCalledExactlyOnceWith();
      expect(reload).not.toHaveBeenCalled();
    });

    it('Then it starts again as they go to another section, at its top', async () => {
      expect.assertions(2);
      await open();
      await releaseInUse();

      goTo('/settimana?dal=2026-12-28');

      expect(replaceState).toHaveBeenLastCalledWith({ navigationId: 3, restart: { release: 'new', top: 0 } }, '');
      expect(reload).toHaveBeenCalledExactlyOnceWith();
    });

    it.each([
      ['as they open a recipe, or they would find the list at its top', '/ricette/lemon-pasta', 'imperative'],
      ['as they go back, for the same reason', '/ricette', 'popstate'],
      ['as they change something in the section they are in', '/oggi?filtro=si', 'imperative'],
    ])('Then not %s', async (_when, url, trigger) => {
      expect.assertions(1);
      await open();
      await releaseInUse();

      goTo(url, trigger);

      expect(reload).not.toHaveBeenCalled();
    });

    it('Then it starts again as they come back from another app, where they were, once the api answers', async () => {
      expect.assertions(3);
      await open();
      await releaseInUse();

      await leaveAndComeBack();

      expect(reload).not.toHaveBeenCalled();

      await answer('new');

      expect(replaceState).toHaveBeenLastCalledWith({ navigationId: 3, restart: { release: 'new', top: 640 } }, '');
      expect(reload).toHaveBeenCalledExactlyOnceWith();
    });

    it('Then without a network it stays as it is: the page on hand would come back empty', async () => {
      expect.assertions(2);
      await open();
      await releaseInUse();
      await leaveAndComeBack();

      goTo('/spesa');

      expect(reload).not.toHaveBeenCalled();

      await answer('new');

      expect(reload).toHaveBeenCalledExactlyOnceWith();
    });
  });

  describe('When something would be lost', () => {
    it.each<[string, (isGoing: boolean) => void]>([
      [
        'a field is being written in',
        (isGoing): void => void (page.activeElement = isGoing ? document.createElement('textarea') : null),
      ],
      ['a fold is open', (isGoing): void => void querySelector.mockReturnValue(isGoing ? {} : null)],
      ['a piece of the app holds it', (isGoing): void => holdWhile(isGoing)],
    ])('Then it waits while %s', async (_what, set) => {
      expect.assertions(3);
      await open();
      await releaseInUse();
      set(true);

      await leaveAndComeBack();
      await answer('new');
      goTo('/spesa');

      expect(reload).not.toHaveBeenCalled();

      set(false);

      expect(reload, 'nothing has told the app yet').not.toHaveBeenCalled();

      goTo('/ricette');

      expect(reload).toHaveBeenCalledExactlyOnceWith();
    });

    it('Then a button that has the keyboard’s place holds nothing', async () => {
      expect.assertions(1);
      await open();
      await releaseInUse();
      page.activeElement = document.createElement('button');

      goTo('/spesa');

      expect(reload).toHaveBeenCalledExactlyOnceWith();
    });

    it('Then it does not start again out of view, where a phone may stop it half way', async () => {
      expect.assertions(1);
      await open();
      page.hidden = true;
      page.dispatchEvent(new Event('visibilitychange'));

      await answer('new');

      expect(reload).not.toHaveBeenCalled();
    });
  });

  describe('When it has started again, and is still the old one', () => {
    it('Then it leaves it there until the person comes back', async () => {
      expect.assertions(2);
      await open({ release: 'new', top: 0 });
      await answer('new');
      goTo('/spesa');

      expect(reload, 'it would start again for ever').not.toHaveBeenCalled();

      await leaveAndComeBack();
      await answer('new');

      expect(reload).toHaveBeenCalledExactlyOnceWith();
    });

    it('Then the one after it is not stopped', async () => {
      expect.assertions(1);
      await open({ release: 'new', top: 0 });

      await answer('newer');

      expect(reload).toHaveBeenCalledExactlyOnceWith();
    });
  });

  it('Then a page that does not say its release never starts again', async () => {
    expect.assertions(2);
    await open(undefined, '');

    await answer('new');

    expect(checkForUpdate).not.toHaveBeenCalled();
    expect(reload).not.toHaveBeenCalled();
  });

  /**
   * Has a piece of the app hold it, or let it go.
   *
   * @param isGoing - whether there is something to lose.
   */
  function holdWhile(isGoing: boolean): void {
    const holds = TestBed.inject(HOLDS);
    holds.clear();
    holds.add(() => false).add(() => isGoing);
  }
});
