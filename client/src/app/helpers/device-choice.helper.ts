import { DOCUMENT, inject, signal } from '@angular/core';
import type { DeviceChoice } from '@models';

/**
 * Something a person turns on or off on this device alone, which its browser remembers (ADR 0025). It is off until they
 * turn it on, and where the browser refuses its storage it is off again the next time.
 *
 * Call it where `inject()` works, as in the fields of a service.
 *
 * @param key - where the browser keeps it.
 * @returns the choice.
 */
export function deviceChoiceAt(key: string): DeviceChoice {
  const page = inject(DOCUMENT).defaultView!;
  const isOn = signal(isKeptOn(page, key));
  return {
    isOn: isOn.asReadonly(),
    turn: (next): void => {
      isOn.set(next);
      try {
        if (next) page.localStorage.setItem(key, 'on');
        else page.localStorage.removeItem(key);
      } catch {
        // The browser refused its storage: the choice holds until the app closes.
      }
    },
  };
}

/**
 * @param page - the window of the app.
 * @param key - where the browser keeps the choice.
 * @returns whether it kept that it is on; not when it refuses its storage.
 */
function isKeptOn(page: Window, key: string): boolean {
  try {
    return page.localStorage.getItem(key) === 'on';
  } catch {
    return false;
  }
}
