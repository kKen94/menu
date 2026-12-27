import type { CanMatchFn } from '@angular/router';
import { CONSTANTS } from '@constants';
import { isDay } from './days.helper';

/**
 * Lets the address of a meal through only when its day exists: anybody can write an address.
 *
 * @param _route - the route.
 * @param segments - the parts of the address: the second is the day.
 * @returns whether the page can open.
 */
export const hasDay: CanMatchFn = (_route, segments) => isDay(segments[1]?.path ?? '');

/**
 * Tells which section an address opens.
 *
 * @param url - the address, from its first slash.
 * @returns the section's path; nothing for a page inside one, such as a recipe.
 */
export function sectionOf(url: string): string | undefined {
  const [path] = url.split(/[?#]/);
  return CONSTANTS.NAV_LINKS.find(link => link.path === path)?.path;
}
