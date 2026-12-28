import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CONSTANTS } from '@constants';
import { CLOCK } from '@helpers';
import { CookingService } from '@services';
import { NOON } from '../mocks/day.mock';

describe('Given the cooking service', () => {
  let now: number;

  /**
   * Opens the app, as if for the first time: nothing is left of it but what the browser kept.
   *
   * @returns its cooking service.
   */
  const openApp = (): CookingService => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), { provide: CLOCK, useValue: (): Date => new Date(now) }],
    });
    return TestBed.inject(CookingService);
  };

  beforeEach(() => {
    localStorage.clear();
    now = NOON;
  });

  describe('When a recipe has not been touched', () => {
    it('Then no step is done, and the servings are not chosen', () => {
      expect.assertions(1);

      expect(openApp().of('soup')).toEqual({ done: [] });
    });
  });

  describe('When the cooking goes on', () => {
    it('Then a step is ticked, and the tick comes off', () => {
      expect.assertions(2);
      const cooking = openApp();

      cooking.toggleStep('soup', 1);
      cooking.toggleStep('soup', 3);

      expect(cooking.of('soup').done).toEqual([1, 3]);

      cooking.toggleStep('soup', 1);

      expect(cooking.of('soup').done).toEqual([3]);
    });

    it('Then starting again takes every tick off, and keeps the servings', () => {
      expect.assertions(1);
      const cooking = openApp();
      cooking.setServings('soup', 4);
      cooking.toggleStep('soup', 1);

      cooking.restart('soup');

      expect(cooking.of('soup')).toMatchObject({ servings: 4, done: [] });
    });

    it('Then each recipe has its own', () => {
      expect.assertions(1);
      const cooking = openApp();

      cooking.toggleStep('soup', 1);

      expect(cooking.of('pie').done).toEqual([]);
    });

    it.each([0, 21])('Then %d servings change nothing', servings => {
      expect.assertions(1);
      const cooking = openApp();
      cooking.setServings('soup', 4);

      cooking.setServings('soup', servings);

      expect(cooking.of('soup').servings).toBe(4);
    });
  });

  describe('When the app was closed halfway', () => {
    it('Then the cooking goes on from there', () => {
      expect.assertions(2);
      openApp().toggleStep('soup', 2);

      expect(localStorage.getItem(CONSTANTS.COOKING_STORAGE_KEY)).toBe(
        JSON.stringify({ soup: { done: [2], at: NOON } }),
      );
      expect(openApp().of('soup').done).toEqual([2]);
    });

    it('Then after twelve hours it starts from the first step', () => {
      expect.assertions(1);
      const at = NOON - CONSTANTS.COOKING_KEPT_HOURS * 3_600_000;
      localStorage.setItem(CONSTANTS.COOKING_STORAGE_KEY, JSON.stringify({ soup: { done: [2], at } }));

      expect(openApp().of('soup').done).toEqual([]);
    });
  });

  describe('When a page stays open until the next day', () => {
    it('Then the old recipes are forgotten when asked to, and the recent ones are not', () => {
      expect.assertions(2);
      const cooking = openApp();
      cooking.toggleStep('soup', 1);
      now += 10 * 3_600_000;
      cooking.toggleStep('pie', 1);
      now += 3 * 3_600_000;

      cooking.forgetOld();

      expect(cooking.of('soup').done).toEqual([]);
      expect(cooking.of('pie').done).toEqual([1]);
    });
  });

  describe('When the browser refuses its storage', () => {
    it('Then it starts with nothing done, and a tick still holds until the page closes', () => {
      expect.assertions(2);
      const refuse = (): never => {
        throw new DOMException('The storage is off.', 'SecurityError');
      };
      vi.spyOn(Storage.prototype, 'getItem').mockImplementation(refuse);
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse);
      const cooking = openApp();

      expect(cooking.of('soup').done).toEqual([]);

      cooking.toggleStep('soup', 1);

      expect(cooking.of('soup').done).toEqual([1]);
    });
  });
});
