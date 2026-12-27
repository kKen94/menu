import { DOCUMENT, InjectionToken, type WritableSignal, inject, signal } from '@angular/core';
import type { Restart } from '@models';

/** The release the api runs, as its last answer said; nothing until one says it, or once the network has lost one. */
export const API_RELEASE = new InjectionToken<WritableSignal<string | undefined>>('API_RELEASE', {
  factory: (): WritableSignal<string | undefined> => signal<string | undefined>(undefined),
});

/** The release this page was built as: the image writes it in index.html, `dev` on a developer's machine. */
export const PAGE_RELEASE = new InjectionToken<string | undefined>('PAGE_RELEASE', {
  factory: (): string | undefined => inject(DOCUMENT).querySelector<HTMLMetaElement>('meta[name=release]')?.content,
});

/** What the app wrote down before it started again on another release; nothing when somebody opened it. */
export const RESTART = new InjectionToken<Restart | undefined>('RESTART', {
  factory: (): Restart | undefined => restartIn(inject(DOCUMENT).defaultView?.history),
});

/**
 * Starts the app again, on the page it is at. What it has to know afterwards goes in the state of the browser's history,
 * which outlives the restart and needs no storage.
 *
 * @param window - the app's window.
 * @param restart - what to know afterwards.
 */
export function startAgain(
  { history, location }: Pick<Window, 'history'> & { location: Pick<Location, 'reload'> },
  restart: Restart,
): void {
  history.replaceState({ ...(history.state as object | null), restart }, '');
  location.reload();
}

/**
 * Reads what the app wrote down before it started again, and takes it away: the next time the page loads it is somebody
 * who opens it.
 *
 * @param history - the browser's history.
 * @returns what was written; nothing when nothing was.
 */
function restartIn(history: History | undefined): Restart | undefined {
  const { restart, ...rest } = (history?.state ?? {}) as { restart?: Restart };
  if (restart) history?.replaceState(rest, '');
  return restart;
}
