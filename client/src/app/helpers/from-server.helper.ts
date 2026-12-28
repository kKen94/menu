import { DOCUMENT, inject } from '@angular/core';
import { CONSTANTS } from '@constants';

/**
 * Writes the address of a page so that the server gives it, and with it the login when that has expired: the service
 * worker, which opens every page from the copy on the phone, leaves this one alone (ADR 0027).
 *
 * @param url - the page, as the router writes it; the first one when no page has opened yet.
 * @returns the address, without the point of the page it was opened at (`#…`): to an address that differs only there a
 *   browser goes without asking anybody.
 */
export function fromServer(url = '/'): string {
  const [page = '/'] = url.split('#');
  return `${page}${page.includes('?') ? '&' : '?'}${CONSTANTS.FROM_SERVER}`;
}

/**
 * Takes that word out of the address of the page the login came back to: opened again, the page is the phone's.
 *
 * Call it where `inject()` works, before the router reads the address.
 */
export function backFromServer(): void {
  const { location, history } = inject(DOCUMENT).defaultView!;
  const search = new URLSearchParams(location.search);
  if (!search.has(CONSTANTS.FROM_SERVER)) return;
  search.delete(CONSTANTS.FROM_SERVER);
  history.replaceState(history.state, '', `${location.pathname}${search.size > 0 ? `?${search}` : ''}${location.hash}`);
}
