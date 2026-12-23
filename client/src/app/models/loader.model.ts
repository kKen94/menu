import type { Signal } from '@angular/core';
import type { Loadable } from './loadable.model';

/** Asks the api questions of one kind, one at a time, and holds what a page shows of the answers. */
export interface Loader<Q, A> {
  /** The answer, as a page shows it. */
  state: Signal<Loadable<A>>;
  /** Asks a question, in place of the one before. The same one again brings its answer up to date. */
  ask: (question: Q) => void;
}
