import { TestBed } from '@angular/core/testing';
import { HOLDS } from '@helpers';

/**
 * Tells whether something in the app would be lost now, if it started again on another release.
 *
 * @returns whether the app waits.
 */
export function isAppHeld(): boolean {
  return [...TestBed.inject(HOLDS)].some(isGoing => isGoing());
}
