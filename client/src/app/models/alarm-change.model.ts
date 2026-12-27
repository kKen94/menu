import type { Timer } from './timer.model';

/** Something the api does not know yet: a timer whose alarm it is to set, or one whose alarm it is to take away. */
export interface AlarmChange {
  /** The timer's id. */
  id: string;
  /** The timer, when its alarm is to be set; nothing when it is to be taken away. */
  timer?: Timer;
}
