import { computed, linkedSignal, signal, untracked } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { type Observable, map } from 'rxjs';
import type { Loader } from '@models';
import { loadProblemOf } from './load-problem.helper';

/**
 * Makes a loader: a facade's one way to give a page something from the api. The last answer stays while the next is on
 * its way, so a page never goes blank; a new question drops the answer to the one before, if it is still to come.
 *
 * Call it where `inject()` works, as in a facade's fields.
 *
 * @param request - makes the request for a question.
 * @returns the loader, which asks nothing until its `ask` is called.
 */
export function loaderOf<Q extends string | object, A>(request: (question: Q) => Observable<A>): Loader<Q, A> {
  const question = signal<Q | undefined>(undefined);
  const answers = rxResource({
    params: () => question(),
    stream: ({ params }) => request(params).pipe(map(answer => ({ question: params, answer }))),
  });
  const last = linkedSignal<{ question: Q; answer: A } | undefined, { question: Q; answer: A } | undefined>({
    source: () => (answers.hasValue() ? answers.value() : undefined),
    computation: (arrived, previous) => arrived ?? previous?.value,
  });
  return {
    state: computed(() => ({
      value: last()?.answer,
      answered: last() !== undefined && last()?.question === question(),
      loading: answers.isLoading(),
      problem: loadProblemOf(answers.error()),
    })),
    ask: (next): void => {
      const isSame = JSON.stringify(untracked(question)) === JSON.stringify(next);
      if (isSame) answers.reload();
      else question.set(next);
    },
  };
}
