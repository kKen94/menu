import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ShoppingItem } from '@models';
import { type OpenPage, openPage } from '../support/open-page';
import { find, textOf } from '../support/render';
import { FOR_PASTA, shoppingItem } from '../support/sample-shopping';

const FLOUR = shoppingItem({ id: 1, quantity: 200, unit: 'g', recipe: FOR_PASTA });
const LEMON = shoppingItem({ id: 2, name: 'Lemon', aisle: 'produce' });
const SALT = shoppingItem({ id: 3, name: 'Salt', aisle: 'at_home', status: 'to_check', recipe: FOR_PASTA });

/**
 * Answers the one request there is with the whole list, as the api always does.
 *
 * @param page - the page.
 * @param items - the lines.
 * @returns what was asked: the method, the address and the body.
 */
async function answer(page: OpenPage, ...items: ShoppingItem[]): Promise<unknown[]> {
  await page.settle();
  const asked = page.http.expectOne(() => true);
  asked.flush({ items });
  await page.settle();
  return [asked.request.method, asked.request.url, asked.request.body as unknown];
}

/**
 * Has the network lose the one request there is.
 *
 * @param page - the page.
 */
async function lose(page: OpenPage): Promise<void> {
  await page.settle();
  page.http.expectOne(() => true).error(new ProgressEvent('error'));
  await page.settle();
}

/**
 * Opens Spesa, and answers for the api.
 *
 * @param items - the lines of the list.
 * @returns the page, with its list.
 */
async function openList(...items: ShoppingItem[]): Promise<OpenPage> {
  const page = await openPage('/spesa');
  await answer(page, ...items);
  return page;
}

const texts = (page: OpenPage, selector: string): string[] =>
  [...page.element().querySelectorAll(selector)].map(textOf);

/**
 * Presses something on the page, as with the keyboard, which is then on it.
 *
 * @param page - the page.
 * @param selector - the button's selector.
 */
async function press(page: OpenPage, selector: string): Promise<void> {
  const button = find(page.element(), selector);
  button.focus();
  button.click();
  await page.settle();
}

/**
 * Writes something to buy, and sends it.
 *
 * @param page - the page.
 * @param text - what to write.
 * @returns the field.
 */
async function write(page: OpenPage, text: string): Promise<HTMLInputElement> {
  const field = find(page.element(), '#shopping-add') as HTMLInputElement;
  field.value = text;
  find(page.element(), '[data-automation=add]').click();
  await page.settle();
  return field;
}

describe('Given the page Spesa', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  describe('When it opens', () => {
    it('Then it says that it is loading, and then shows what to buy by place', async () => {
      expect.assertions(4);
      const page = await openPage('/spesa');

      expect(texts(page, '[data-automation=loading], [data-automation=progress]')).toEqual(['Carico la lista']);

      await expect(answer(page, FLOUR, LEMON)).resolves.toEqual(['GET', '/api/shopping', null]);
      expect(texts(page, '[data-automation=place]')).toEqual([
        'Frutta e verdura Lemon',
        'Scaffale Flour Lemon pasta 200 g',
      ]);
      expect(texts(page, '[data-automation=loading], [data-automation=progress]')).toEqual(['2 cose da prendere']);
    });

    it('Then an empty list says how to fill it', async () => {
      expect.assertions(3);

      const page = await openList();

      expect(texts(page, '[data-automation=progress]')).toEqual(['Niente da comprare']);
      expect(find(page.element(), '[data-automation=empty] a').getAttribute('href')).toBe('/ricette');
      expect(page.element().querySelector('[data-automation=clear]')).toBeNull();
    });

    it('Then a list that never arrived says why, and is asked for again', async () => {
      expect.assertions(2);
      const page = await openPage('/spesa');
      await lose(page);

      expect(textOf(find(page.element(), '[role=alert]'))).toContain('Non arrivo al server');

      await press(page, '[data-automation=retry]');
      await answer(page, LEMON);

      expect(texts(page, '[data-automation=place]')).toEqual(['Frutta e verdura Lemon']);
    });
  });

  describe('When the person shops', () => {
    it('Then a press takes something, and another puts it back', async () => {
      expect.assertions(4);
      const page = await openList(FLOUR, LEMON);

      await press(page, '[data-automation=place] button');

      expect(texts(page, '[aria-pressed=true]')).toEqual(['Lemon']);
      expect(texts(page, '[data-automation=progress]')).toEqual(['1 presa su 2']);

      await answer(page, FLOUR, { ...LEMON, status: 'taken' });
      await press(page, '[data-automation=place] button');

      expect(texts(page, '[aria-pressed=true]')).toEqual([]);
      await expect(answer(page, FLOUR, LEMON)).resolves.toEqual([
        'PATCH',
        '/api/shopping/items',
        { items: [{ id: 2, status: 'to_buy' }] },
      ]);
    });

    it('Then without a network the ticks hold, and the page says so', async () => {
      expect.assertions(3);
      const page = await openList(FLOUR, LEMON);
      await press(page, '[data-automation=place] button');

      await lose(page);

      expect(texts(page, '[aria-pressed=true]')).toEqual(['Lemon']);
      expect(texts(page, 'menu-load-problem')).toEqual([
        'Non arrivo al server: le spunte restano salvate qui. Riprova',
      ]);

      await press(page, '[data-automation=retry]');
      await answer(page, FLOUR, { ...LEMON, status: 'taken' });
      await answer(page, FLOUR, { ...LEMON, status: 'taken' });

      expect(texts(page, 'menu-load-problem')).toEqual([]);
    });

    it('Then what is missing at home goes among the things to buy, and comes back', async () => {
      expect.assertions(6);
      const page = await openList(LEMON, SALT);

      expect(texts(page, '[data-automation=at-home] summary')).toEqual([
        'Di solito in casa 1 da controllare: tocca quello che manca',
      ]);
      expect(texts(page, '[data-automation=place]')).toEqual(['Frutta e verdura Lemon']);

      await press(page, '[data-automation=at-home] button');
      await expect(answer(page, LEMON, { ...SALT, status: 'to_buy' })).resolves.toContainEqual({
        items: [{ id: 3, status: 'to_buy' }],
      });

      expect(texts(page, '[data-automation=place]')).toEqual(['Frutta e verdura Lemon', 'Scaffale Salt Lemon pasta']);
      expect(texts(page, '[data-automation=at-home] summary')).toEqual(['Di solito in casa Manca tutto: è in lista']);

      await press(page, '[data-automation=at-home] button');

      expect(texts(page, '[data-automation=place]')).toEqual(['Frutta e verdura Lemon']);
    });
  });

  describe('When the person writes something to buy', () => {
    it('Then it is added, and the field is free for the next one', async () => {
      expect.assertions(6);
      const page = await openList(LEMON);

      const field = await write(page, ' Oats ');

      expect(field.value).toBe('');
      expect(texts(page, '[data-automation=adding]')).toEqual(['Aggiungo: Oats…']);
      await expect(answer(page, LEMON, shoppingItem({ id: 4, name: 'Oats' }))).resolves.toEqual([
        'POST',
        '/api/shopping/items',
        { name: 'Oats' },
      ]);
      expect(texts(page, '[data-automation=adding]')).toEqual([]);
      expect(texts(page, '[data-automation=added]')).toEqual(['Aggiunto: Oats']);
      expect(texts(page, '[data-automation=place]')).toEqual(['Frutta e verdura Lemon', 'Scaffale Oats']);
    });

    it('Then the things on their way are all said, each until it is there', async () => {
      expect.assertions(2);
      const page = await openList(LEMON);
      await write(page, 'Oats');
      await write(page, 'Milk');

      expect(texts(page, '[data-automation=adding]')).toEqual(['Aggiungo: Oats, Milk…']);

      await answer(page, LEMON);

      expect(texts(page, '[data-automation=adding]')).toEqual(['Aggiungo: Milk…']);
    });

    it('Then a field with nothing in it adds nothing', async () => {
      expect.assertions(1);
      const page = await openList(LEMON);

      await write(page, '  ');

      expect(page.http.match(() => true)).toEqual([]);
    });

    it('Then what does not get through is said by name, even once something else does, and tried again', async () => {
      expect.assertions(4);
      const page = await openList(LEMON);
      await write(page, 'Oats');
      await lose(page);
      await write(page, 'Milk');
      await lose(page);
      await write(page, 'Rice');
      await answer(page, LEMON);

      expect(texts(page, 'menu-shopping-add menu-load-problem')).toEqual([
        'Non arrivo al server: non ho aggiunto Oats, Milk. Riprova',
      ]);

      await press(page, 'menu-shopping-add [data-automation=retry]');

      await expect(answer(page, LEMON)).resolves.toContainEqual({ name: 'Oats' });
      await expect(answer(page, LEMON)).resolves.toContainEqual({ name: 'Milk' });
      expect(texts(page, 'menu-shopping-add menu-load-problem')).toEqual([]);
    });
  });

  describe('When the shopping is done', () => {
    it.each([
      ['Togli le cose prese', FLOUR],
      ['Svuota la lista', { ...FLOUR, status: 'taken' }],
      ['Svuota la lista', SALT],
    ] as [string, ShoppingItem][])('Then a button takes out what is taken: «%s»', async (label, other) => {
      expect.assertions(5);
      const page = await openList({ ...LEMON, status: 'taken' }, other);

      expect(texts(page, '[data-automation=clear]')).toEqual([label]);

      await press(page, '[data-automation=clear]');

      expect(find(page.element(), '[data-automation=clear]').getAttribute('aria-disabled')).toBe('true');

      await press(page, '[data-automation=clear]');

      await expect(answer(page)).resolves.toEqual(['DELETE', '/api/shopping/taken', null]);
      // The second press, made while the first was on its way, asked nothing.
      expect(page.http.match(() => true)).toEqual([]);
      expect(document.activeElement?.getAttribute('aria-label')).toBe('Lista della spesa');
    });

    it('Then with nothing taken there is no button', async () => {
      expect.assertions(1);

      const page = await openList(FLOUR, LEMON, SALT);

      expect(page.element().querySelector('[data-automation=clear]')).toBeNull();
    });

    it('Then when it does not get through nothing goes, and it can be tried again', async () => {
      expect.assertions(4);
      const page = await openList({ ...LEMON, status: 'taken' });
      await press(page, '[data-automation=clear]');

      await lose(page);

      expect(texts(page, 'menu-load-problem')).toEqual(['Non arrivo al server: qui non è cambiato niente. Riprova']);
      expect(texts(page, '[aria-pressed=true]')).toEqual(['Lemon']);

      await press(page, 'menu-load-problem [data-automation=retry]');

      await expect(answer(page)).resolves.toContain('DELETE');
      expect(texts(page, 'menu-load-problem')).toEqual([]);
    });
  });

  describe('When the page comes back into view, or the network does', () => {
    it.each([
      ['view', document, 'visibilitychange'],
      ['network', window, 'online'],
    ])('Then the list is brought up to date (%s)', async (_case, target, name) => {
      expect.assertions(1);
      const page = await openList(LEMON);

      target.dispatchEvent(new Event(name));
      await answer(page, FLOUR);

      expect(texts(page, '[data-automation=place]')).toEqual(['Scaffale Flour Lemon pasta 200 g']);
    });

    it('Then a page that goes out of view asks nothing', async () => {
      expect.assertions(1);
      const page = await openList(LEMON);
      vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');

      document.dispatchEvent(new Event('visibilitychange'));
      await page.settle();

      expect(page.http.match(() => true)).toEqual([]);
    });
  });
});
