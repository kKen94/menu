import type { Signal } from '@angular/core';
import type { Loadable } from './loadable.model';

/** Asks the api questions of one kind, one at a time, and holds what a page shows of the answers. */
export interface Loader<Q, A> {
  /** The answer, as a page shows it. */
  state: Signal<Loadable<A>>;
  /** Asks a question, in place of the one before. The same one again brings its answer up to date. */
  ask: (question: Q) => void;
  /**
   * Takes the answer to a question that arrived another way, as a change gives back what it changed. One still on its
   * way is dropped, because it is older; and so is this one, when another question has been asked meanwhile.
   */
  take: (question: Q, answer: A) => void;
}
