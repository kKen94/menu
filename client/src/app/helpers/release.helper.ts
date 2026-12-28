import type { Restart } from '@models';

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
export function restartIn(history: History | undefined): Restart | undefined {
  const { restart, ...rest } = (history?.state ?? {}) as { restart?: Restart };
  if (restart) history?.replaceState(rest, '');
  return restart;
}
