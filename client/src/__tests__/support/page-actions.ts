import { TestBed } from '@angular/core/testing';
import { NavigationEnd, Router } from '@angular/router';
import { filter, firstValueFrom } from 'rxjs';
import type { OpenPage } from './open-page';
import { find, textOf } from './render';

/**
 * Answers the request a page has made to an address, which has to be there, and only one.
 *
 * @param page - the page.
 * @param path - the address, without its parameters.
 * @param body - the answer.
 * @returns what was asked: the method, the address with its parameters, and the body.
 */
export async function answer(page: OpenPage, path: string, body: object): Promise<unknown[]> {
  await page.settle();
  const asked = page.http.expectOne(({ url }) => url === path);
  asked.flush(body);
  await page.settle();
  return [asked.request.method, asked.request.urlWithParams, asked.request.body as unknown];
}

/**
 * Has the network lose the request a page has made to an address.
 *
 * @param page - the page.
 * @param path - the address, without its parameters.
 */
export async function lose(page: OpenPage, path: string): Promise<void> {
  await page.settle();
  page.http.expectOne(({ url }) => url === path).error(new ProgressEvent('error'));
  await page.settle();
}

/**
 * Counts the requests a page has made to an address and nobody has answered yet.
 *
 * @param page - the page.
 * @param path - the address, without its parameters.
 * @returns how many they are. Nobody answers them any more.
 */
export async function countAsked(page: OpenPage, path: string): Promise<number> {
  await page.settle();
  return page.http.match(({ url }) => url === path).length;
}

/**
 * Presses something on the page, as with the keyboard, which is then on it.
 *
 * @param page - the page.
 * @param selector - the button's selector.
 * @param index - which one, when the page has more than one.
 */
export async function press(page: OpenPage, selector: string, index = 0): Promise<void> {
  const button = page.element().querySelectorAll<HTMLElement>(selector)[index] ?? find(page.element(), selector);
  button.focus();
  button.click();
  await page.settle();
}

/**
 * Presses something that leads to another page, and waits for that one: the first time it opens it has to be loaded.
 *
 * @param page - the page.
 * @param selector - the selector of what leads there.
 */
export async function leaveBy(page: OpenPage, selector: string): Promise<void> {
  const arrived = firstValueFrom(TestBed.inject(Router).events.pipe(filter(event => event instanceof NavigationEnd)));
  find(page.element(), selector).click();
  await arrived;
  await page.settle();
}

/**
 * Reads some elements of the page.
 *
 * @param page - the page.
 * @param selector - their selector.
 * @returns the text of each.
 */
export function textsOf(page: OpenPage, selector: string): string[] {
  return [...page.element().querySelectorAll(selector)].map(textOf);
}
