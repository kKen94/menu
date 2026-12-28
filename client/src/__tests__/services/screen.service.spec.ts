import { EnvironmentInjector, createEnvironmentInjector, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONSTANTS } from '@constants';
import { ScreenService } from '@services';
import { type FakeScreen, hideApp, takeScreenAway, useFakeScreen } from '../support/fake-screen';

const KEY = CONSTANTS.SCREEN_STORAGE_KEY;

describe('Given the screen, while a recipe is open', () => {
  let browser: FakeScreen;
  let screen: ScreenService;

  /** Opens the app, as if for the first time: nothing is left of it but what the browser kept. */
  const openApp = (): void => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    screen = TestBed.inject(ScreenService);
  };

  /** Lets the service follow what just happened: it does it a moment later. */
  const settle = async (): Promise<void> => {
    TestBed.tick();
    await new Promise(resolve => setTimeout(resolve));
    TestBed.tick();
  };

  /**
   * Opens a page that wants the screen on.
   *
   * @returns the page: destroying it leaves it.
   */
  const openPage = async (): Promise<EnvironmentInjector> => {
    const page = createEnvironmentInjector([], TestBed.inject(EnvironmentInjector));
    page.runInContext(() => screen.keepOnHere());
    await settle();
    return page;
  };

  /**
   * Reads what holds the screen now.
   *
   * @returns how many holds there are.
   */
  const held = (): number => browser.locks.filter(({ released }) => !released).length;

  beforeEach(() => {
    localStorage.clear();
    browser = useFakeScreen();
    openApp();
  });

  afterEach(() => {
    takeScreenAway();
  });

  it('Then it goes off by itself until the person says otherwise', async () => {
    expect.assertions(3);

    await openPage();
    document.body.click();
    await settle();

    expect(screen.canStayOn).toBe(true);
    expect(screen.staysOn()).toBe(false);
    expect(browser.asked()).toBe(0);
  });

  describe('When the person wants it on', () => {
    beforeEach(() => {
      screen.keepOn(true);
    });

    it('Then it stays on from when the page opens to when it is left, and nowhere else', async () => {
      expect.assertions(4);
      await settle();

      expect(browser.asked()).toBe(0);

      const page = await openPage();

      expect(held()).toBe(1);

      page.destroy();
      await settle();
      document.body.click();
      await settle();

      expect(held()).toBe(0);
      expect(browser.asked(), 'a press elsewhere asks nothing').toBe(1);
    });

    it('Then a press while the browser is still answering does not ask for a second hold', async () => {
      expect.assertions(1);
      const page = createEnvironmentInjector([], TestBed.inject(EnvironmentInjector));
      page.runInContext(() => screen.keepOnHere());
      TestBed.tick();
      document.body.click();
      await settle();

      expect(browser.asked()).toBe(1);
    });

    it('Then two pages at once, as when one takes the place of the other, need one hold', async () => {
      expect.assertions(3);
      const first = await openPage();
      const second = await openPage();

      first.destroy();
      await settle();

      expect(held()).toBe(1);
      expect(browser.asked()).toBe(1);

      second.destroy();
      await settle();

      expect(held()).toBe(0);
    });

    it('Then one that wants a press first has it with the next press', async () => {
      expect.assertions(3);
      browser.refuse(true);
      await openPage();

      expect(held()).toBe(0);

      browser.refuse(false);
      document.body.click();
      await settle();

      expect(held()).toBe(1);

      document.body.click();
      await settle();

      expect(browser.asked(), 'a press more asks nothing more').toBe(2);
    });

    it('Then it is held again when the app comes back in front, since the browser had let go', async () => {
      expect.assertions(3);
      await openPage();

      await browser.locks[0]?.release();
      hideApp(true);
      await settle();

      expect(browser.asked(), 'nothing is asked while out of view').toBe(1);

      hideApp(false);
      await settle();

      expect(browser.asked()).toBe(2);
      expect(held()).toBe(1);
    });

    it('Then a page left before the browser has answered holds nothing', async () => {
      expect.assertions(2);
      const page = createEnvironmentInjector([], TestBed.inject(EnvironmentInjector));
      page.runInContext(() => screen.keepOnHere());
      TestBed.tick();
      page.destroy();
      await settle();

      expect(browser.asked()).toBe(1);
      expect(held()).toBe(0);
    });

    it('Then it is let go as soon as the person changes their mind', async () => {
      expect.assertions(3);
      await openPage();

      screen.keepOn(false);
      await settle();

      expect(held()).toBe(0);
      expect(screen.staysOn()).toBe(false);
      expect(localStorage.getItem(KEY)).toBeNull();
    });

    it('Then it is still so when the app opens again', async () => {
      expect.assertions(2);

      openApp();
      await openPage();

      expect(screen.staysOn()).toBe(true);
      expect(held()).toBe(1);
    });
  });

  it('Then a browser that cannot keep it on is asked nothing', async () => {
    expect.assertions(2);
    takeScreenAway();
    openApp();
    screen.keepOn(true);

    await openPage();
    document.body.click();
    await settle();

    expect(screen.canStayOn).toBe(false);
    expect(browser.asked()).toBe(0);
  });

  it('Then a browser that refuses its storage keeps the choice until the app closes', async () => {
    expect.assertions(3);
    const refuse = (): never => {
      throw new DOMException('The storage is off.', 'SecurityError');
    };
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(refuse);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse);
    openApp();

    expect(screen.staysOn()).toBe(false);

    screen.keepOn(true);
    await openPage();

    expect(screen.staysOn()).toBe(true);
    expect(held()).toBe(1);
  });
});
