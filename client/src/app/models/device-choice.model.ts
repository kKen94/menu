import type { Signal } from '@angular/core';

/** Something a person turns on or off on one device alone: its browser remembers it (ADR 0025). */
export interface DeviceChoice {
  /** Whether it is on: not until the person turns it on. */
  isOn: Signal<boolean>;
  /** Turns it on, or off. */
  turn: (isOn: boolean) => void;
}
