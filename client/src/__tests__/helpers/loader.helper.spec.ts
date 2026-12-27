import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { answerOf, loaderOf } from '@helpers';
import { ApiError, type Loadable, type Loader } from '@models';

describe('Given a loader', () => {
  let asked: { question: string; answer$: Subject<string> }[];
  let loader: Loader<string, string>;

  /**
   * Reads what a page would show, once the loader has followed what just happened: it does it a moment later.
   *
   * @returns the loader's state.
   */
  const state = async (): Promise<Loadable<string>> => {
    TestBed.tick();
    await new Promise(resolve => setTimeout(resolve));
    return loader.state();
  };

  /**
   * Asks a question, and answers it when there is an answer.
   *
   * @param question - the question.
   * @param text - the answer; none to leave the request open.
   */
  const ask = async (question: string, text?: string): Promise<void> => {
    loader.ask(question);
    await state();
    if (text === undefined) return;
    asked.at(-1)?.answer$.next(text);
    await state();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    asked = [];
    loader = TestBed.runInInjectionContext(() =>
      loaderOf((question: string) => {
        const request = { question, answer$: new Subject<string>() };
        asked.push(request);
        return request.answer$;
      }),
    );
  });

  it('Then it asks nothing by itself', async () => {
    expect.assertions(2);

    await expect(state()).resolves.toEqual({
      value: undefined,
      answered: false,
      loading: false,
      problem: undefined,
    });
    expect(asked).toEqual([]);
  });

  it('Then a question loads, and its answer arrives', async () => {
    expect.assertions(2);

    await ask('soup');

    expect(loader.state()).toEqual({ value: undefined, answered: false, loading: true, problem: undefined });

    asked[0]?.answer$.next('Leeks');

    await expect(state()).resolves.toEqual({ value: 'Leeks', answered: true, loading: false, problem: undefined });
  });

  it('Then the last answer stays while the next question loads, and says it is an older one', async () => {
    expect.assertions(3);

    await ask('soup', 'Leeks');

    expect(answerOf(loader.state())).toBe('Leeks');

    await ask('pie');

    expect(loader.state()).toEqual({ value: 'Leeks', answered: false, loading: true, problem: undefined });
    expect(answerOf(loader.state())).toBeUndefined();
  });

  it('Then an answer that comes after another question counts for nothing', async () => {
    expect.assertions(3);

    await ask('soup');
    await ask('pie');

    expect(asked[0]?.answer$.observed).toBe(false);

    asked[0]?.answer$.next('Leeks');

    await expect(state()).resolves.toMatchObject({ value: undefined, loading: true });

    asked[1]?.answer$.next('Apples');

    await expect(state()).resolves.toMatchObject({ value: 'Apples', answered: true, loading: false });
  });

  it('Then the same question again brings its answer up to date', async () => {
    expect.assertions(3);

    await ask('soup', 'Leeks');
    await ask('soup');

    expect(loader.state()).toEqual({ value: 'Leeks', answered: true, loading: true, problem: undefined });

    asked[1]?.answer$.next('Leeks and potatoes');

    await expect(state()).resolves.toMatchObject({ value: 'Leeks and potatoes', loading: false });
    expect(asked.map(({ question }) => question)).toEqual(['soup', 'soup']);
  });

  it('Then it takes an answer that came another way, and drops the older one still on its way', async () => {
    expect.assertions(2);

    await ask('soup', 'Leeks');
    await ask('soup');
    loader.take('soup', 'Leeks and potatoes');

    await expect(state()).resolves.toEqual({
      value: 'Leeks and potatoes',
      answered: true,
      loading: false,
      problem: undefined,
    });
    expect(asked[1]?.answer$.observed).toBe(false);
  });

  it('Then an answer to a question that is no longer the last counts for nothing', async () => {
    expect.assertions(1);

    await ask('soup', 'Leeks');
    await ask('pie', 'Apples');
    loader.take('soup', 'Leeks and potatoes');

    await expect(state()).resolves.toMatchObject({ value: 'Apples', answered: true });
  });

  it('Then a failure says why, and leaves the last answer', async () => {
    expect.assertions(1);

    await ask('soup', 'Leeks');
    await ask('soup');
    asked[1]?.answer$.error(new ApiError(0, 'NetworkError', 'No answer.'));

    await expect(state()).resolves.toEqual({ value: 'Leeks', answered: true, loading: false, problem: 'offline' });
  });
});
