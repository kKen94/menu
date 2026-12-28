import { vi } from 'vitest';

/** The browser's hold on the screen, which jsdom does not have. */
export interface FakeScreen {
  /** Every hold it has given, in order. */
  locks: FakeLock[];
  /** Counts the times it was asked for one, the ones refused included. */
  asked: () => number;
  /** From now on it refuses, as Safari does before a press, or gives them again. */
  refuse: (isRefusing: boolean) => void;
}

/** One hold: it ends when somebody lets go of it, or when the browser does. */
class FakeLock {
  released = false;

  release(): Promise<void> {
    this.released = true;
    return Promise.resolve();
  }
}

/**
 * Gives the page a browser that can keep the screen on. The spec takes it away with `takeScreenAway()`.
 *
 * @returns the browser's side of it.
 */
export function useFakeScreen(): FakeScreen {
  let isRefusing = false;
  const locks: FakeLock[] = [];
  const request = vi.fn(() => {
    if (isRefusing) return Promise.reject(new DOMException('No press yet.', 'NotAllowedError'));
    const lock = new FakeLock();
    locks.push(lock);
    return Promise.resolve(lock);
  });
  Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } });
  return {
    locks,
    asked: () => request.mock.calls.length,
    refuse: (next): void => {
      isRefusing = next;
    },
  };
}

/** Takes the browser of {@link useFakeScreen} away: from now on it cannot keep the screen on. */
export function takeScreenAway(): void {
  Reflect.deleteProperty(navigator, 'wakeLock');
}

/**
 * Has the app leave the front, or come back to it.
 *
 * @param isHidden - whether it is out of view.
 */
export function hideApp(isHidden: boolean): void {
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(isHidden);
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(isHidden ? 'hidden' : 'visible');
  document.dispatchEvent(new Event('visibilitychange'));
}
