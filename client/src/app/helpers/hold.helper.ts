import { DestroyRef, inject } from '@angular/core';
import { HOLDS } from './release-tokens.helper';

/**
 * Has the app wait, before it starts again on another release (ADR 0023), while something would be lost: words typed and
 * not saved, a change to try again, a timer that has to sound. Whoever holds something in memory alone says it here.
 *
 * Call it where `inject()` works, as in a constructor: it holds until the component or the service goes.
 *
 * @param isGoing - says whether there is something to lose now.
 */
export function holdAppWhile(isGoing: () => boolean): void {
  const holds = inject(HOLDS);
  holds.add(isGoing);
  inject(DestroyRef).onDestroy(() => holds.delete(isGoing));
}
