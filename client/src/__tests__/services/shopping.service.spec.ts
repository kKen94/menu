import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CONSTANTS } from '@constants';
import { errorInterceptor } from '@interceptors';
import type { LoadProblem, ShoppingItem } from '@models';
import { ShoppingService } from '@services';
import { isAppHeld } from '../support/holds';
import { shoppingItem } from '../support/sample-shopping';

const FLOUR = shoppingItem({ id: 1 });
const LEMON = shoppingItem({ id: 2, name: 'Lemon', aisle: 'produce' });
const TAKEN = 'taken';

describe('Given the shopping service', () => {
  let http: HttpTestingController;
  let shopping: ShoppingService;

  /** Opens the app, as if for the first time: nothing is left of it but what the browser kept. */
  const openApp = (): void => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    shopping = TestBed.inject(ShoppingService);
  };

  /** Lets the service follow what just happened: it does it a moment later. */
  const settle = (): Promise<void> => new Promise(resolve => setTimeout(resolve));

  /**
   * Answers the one request there is with the whole list, as the api always does.
   *
   * @param items - the lines.
   * @returns what was asked: the method, the address and the body.
   */
  const answer = async (...items: ShoppingItem[]): Promise<unknown[]> => {
    await settle();
    const asked = http.expectOne(() => true);
    asked.flush({ items });
    await settle();
    return [asked.request.method, asked.request.url, asked.request.body as unknown];
  };

  /**
   * Refuses the one request there is.
   *
   * @param status - the answer's status; 0 when the network loses the request.
   */
  const refuse = async (status: number): Promise<void> => {
    await settle();
    const asked = http.expectOne(() => true);
    if (status === 0) asked.error(new ProgressEvent('error'));
    else asked.flush(null, { status, statusText: 'Refused' });
    await settle();
  };

  /** Opens the app, and gives it the list. */
  const openList = async (): Promise<void> => {
    openApp();
    shopping.refresh();
    await answer(FLOUR, LEMON);
  };

  const statuses = (): string[] | undefined => shopping.items()?.map(({ status }) => status);

  beforeEach(() => {
    localStorage.clear();
    openApp();
  });

  describe('When the list is asked for', () => {
    it('Then nothing is known of it until it arrives', async () => {
      expect.assertions(5);

      expect(shopping.items()).toBeUndefined();

      shopping.refresh();

      expect(shopping.loading()).toBe(true);
      await expect(answer(FLOUR, LEMON)).resolves.toEqual(['GET', '/api/shopping', null]);
      expect(shopping.loading()).toBe(false);
      expect(shopping.items()).toEqual([FLOUR, LEMON]);
    });

    it.each<[LoadProblem, number]>([
      ['offline', 0],
      ['signed-out', 401],
      ['failed', 500],
    ])('Then when it does not arrive, it says why (%s), until it does', async (problem, status) => {
      expect.assertions(3);

      shopping.refresh();
      await refuse(status);

      expect([shopping.items(), shopping.loading(), shopping.problem()]).toEqual([undefined, false, problem]);

      shopping.refresh();
      await answer(FLOUR);

      expect(shopping.problem()).toBeUndefined();
      expect(shopping.items()).toEqual([FLOUR]);
    });

    it('Then it waits a while, and no longer: a signal can be there and not work', async () => {
      expect.assertions(1);

      shopping.refresh();
      await settle();

      expect(http.expectOne('/api/shopping').request.timeout).toBe(CONSTANTS.SHOPPING_TIMEOUT_MS);
    });

    it('Then it is asked again once, however many times it is wanted while an answer is on its way', async () => {
      expect.assertions(2);

      shopping.refresh();
      await settle();
      shopping.refresh();
      shopping.refresh();
      await answer(FLOUR);
      await answer(FLOUR, LEMON);

      expect(shopping.items()).toHaveLength(2);
      expect(shopping.loading()).toBe(false);
    });
  });

  describe('When something is ticked', () => {
    it('Then it shows at once, and the api is told', async () => {
      expect.assertions(4);
      await openList();

      shopping.setStatus([1, 2], TAKEN);

      expect(statuses()).toEqual([TAKEN, TAKEN]);
      await expect(answer({ ...FLOUR, status: TAKEN }, { ...LEMON, status: TAKEN })).resolves.toEqual([
        'PATCH',
        '/api/shopping/items',
        {
          items: [
            { id: 1, status: TAKEN },
            { id: 2, status: TAKEN },
          ],
        },
      ]);
      expect(statuses()).toEqual([TAKEN, TAKEN]);
      expect(shopping.loading()).toBe(false);
    });

    it('Then the ticks made while others are on their way go out together, after them', async () => {
      expect.assertions(2);
      await openList();
      shopping.setStatus([1], TAKEN);
      await settle();

      shopping.setStatus([2], TAKEN);
      shopping.setStatus([2], 'to_buy');
      shopping.setStatus([1], 'to_buy');
      // The answer knows nothing of what the person did meanwhile.
      await answer({ ...FLOUR, status: TAKEN }, LEMON);

      expect(statuses()).toEqual(['to_buy', 'to_buy']);
      await expect(answer(FLOUR, LEMON)).resolves.toEqual([
        'PATCH',
        '/api/shopping/items',
        {
          items: [
            { id: 1, status: 'to_buy' },
            { id: 2, status: 'to_buy' },
          ],
        },
      ]);
    });

    it('Then a tick the api refuses is dropped, so what comes after can leave', async () => {
      expect.assertions(3);
      await openList();
      shopping.setStatus([1], TAKEN);

      await refuse(400);

      expect(statuses()).toEqual(['to_buy', 'to_buy']);
      expect(shopping.problem()).toBe('failed');

      shopping.refresh();

      await expect(answer(FLOUR, LEMON)).resolves.toEqual(['GET', '/api/shopping', null]);
    });
  });

  describe('When there is no network', () => {
    it.each([0, 401, 500, 504])('Then the ticks stay, and go out before the next request (%d)', async status => {
      expect.assertions(5);
      await openList();
      shopping.setStatus([1], TAKEN);

      await refuse(status);

      expect(statuses()).toEqual([TAKEN, 'to_buy']);
      expect(shopping.problem()).toBeDefined();

      shopping.refresh();

      await expect(answer({ ...FLOUR, status: TAKEN }, LEMON)).resolves.toEqual([
        'PATCH',
        '/api/shopping/items',
        { items: [{ id: 1, status: TAKEN }] },
      ]);
      await expect(answer({ ...FLOUR, status: TAKEN }, LEMON)).resolves.toEqual(['GET', '/api/shopping', null]);
      expect(shopping.problem()).toBeUndefined();
    });

    it('Then the list and the ticks are still there when the app is opened again', async () => {
      expect.assertions(2);
      await openList();
      shopping.setStatus([2], TAKEN);
      await refuse(0);

      openApp();

      expect(statuses()).toEqual(['to_buy', TAKEN]);

      shopping.refresh();

      await expect(answer(FLOUR, { ...LEMON, status: TAKEN })).resolves.toEqual([
        'PATCH',
        '/api/shopping/items',
        { items: [{ id: 2, status: TAKEN }] },
      ]);
    });

    it('Then a request waits for the ones before, and gives way to none', async () => {
      expect.assertions(3);
      await openList();
      shopping.refresh();
      await settle();

      const added = shopping.add('Oats');
      await refuse(0);

      expect(shopping.problem()).toBe('offline');
      await expect(answer(FLOUR, LEMON, shoppingItem({ id: 3, name: 'Oats' }))).resolves.toEqual([
        'POST',
        '/api/shopping/items',
        { name: 'Oats' },
      ]);
      await expect(added).resolves.toBeUndefined();
    });
  });

  describe('When the person changes the list', () => {
    type Changed = Promise<LoadProblem | undefined>;
    const CHANGES: [string, unknown[], () => Changed][] = [
      ['adds something', ['POST', '/api/shopping/items', { name: 'Oats' }], (): Changed => shopping.add('Oats')],
      [
        'adds a recipe',
        ['PUT', '/api/shopping/recipes/lemon-pasta', { servings: 3 }],
        (): Changed => shopping.addRecipe('lemon-pasta', 3),
      ],
      [
        'adds some recipes',
        ['PUT', '/api/shopping/recipes', { recipes: [{ id: 'lemon-pasta', servings: 3 }] }],
        (): Changed => shopping.addRecipes([{ id: 'lemon-pasta', servings: 3 }]),
      ],
      [
        'takes a recipe out',
        ['DELETE', '/api/shopping/recipes/lemon-pasta', null],
        (): Changed => shopping.removeRecipe('lemon-pasta'),
      ],
      ['takes out what is taken', ['DELETE', '/api/shopping/taken', null], (): Changed => shopping.removeTaken()],
    ];

    it.each(CHANGES)('Then who %s sees the list the api answers with', async (_case, request, change) => {
      expect.assertions(3);

      const changed = change();

      await expect(answer(LEMON)).resolves.toEqual(request);
      await expect(changed).resolves.toBeUndefined();
      expect(shopping.items()).toEqual([LEMON]);
    });

    it.each(CHANGES)('Then who %s knows when it did not get through', async (_case, _request, change) => {
      expect.assertions(3);
      await openList();

      const changed = change();
      await refuse(0);

      await expect(changed).resolves.toBe('offline');
      expect(shopping.items()).toEqual([FLOUR, LEMON]);
      // Whoever asked says it: the page's own line is for what the app asks by itself.
      expect(shopping.problem()).toBeUndefined();
    });

    it('Then the app does not start again before every change has ended, one that waits its turn too', async () => {
      expect.assertions(4);
      await openList();
      shopping.refresh();
      await settle();

      expect(isAppHeld(), 'the list alone').toBe(false);

      const [added, removed] = [shopping.add('Oats'), shopping.removeRecipe('lemon-pasta')];
      await answer(FLOUR, LEMON);

      expect(isAppHeld()).toBe(true);

      await answer(FLOUR, LEMON);
      await added;

      expect(isAppHeld(), 'the other one is still to leave').toBe(true);

      await refuse(0);
      await removed;

      expect(isAppHeld()).toBe(false);
    });

    it('Then what is taken is told before it is taken out, or nothing is', async () => {
      expect.assertions(3);
      await openList();
      shopping.setStatus([1], TAKEN);
      await refuse(0);

      const cleared = shopping.removeTaken();
      await refuse(0);

      await expect(cleared).resolves.toBe('offline');
      expect(statuses()).toEqual([TAKEN, 'to_buy']);
      expect(http.match(() => true)).toEqual([]);
    });
  });

  it('Then a browser that refuses its storage shows the list all the same', async () => {
    expect.assertions(2);
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Denied', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Full', 'QuotaExceededError');
    });
    await openList();

    shopping.setStatus([1], TAKEN);

    expect(statuses()).toEqual([TAKEN, 'to_buy']);
    await expect(answer({ ...FLOUR, status: TAKEN }, LEMON)).resolves.toContain('PATCH');
  });
});
