import { InjectionToken } from '@angular/core';

/**
 * What time it is now: the one place the client reads the time, so a spec can set it. The days helper turns the moment
 * into a day.
 */
export const CLOCK = new InjectionToken<() => Date>('CLOCK', { factory: () => (): Date => new Date() });
