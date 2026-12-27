import type { CanMatchFn } from '@angular/router';
import { isDay } from './days.helper';

/**
 * Lets the address of a meal through only when its day exists: anybody can write an address.
 *
 * @param _route - the route.
 * @param segments - the parts of the address: the second is the day.
 * @returns whether the page can open.
 */
export const hasDay: CanMatchFn = (_route, segments) => isDay(segments[1]?.path ?? '');
