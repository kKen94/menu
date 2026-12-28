import type { PushNotification } from './push.model.ts';

/** The alarm of a timer, as the page asks for it. */
export interface NewAlarm extends PushNotification {
  /** In how many seconds it rings, from now. */
  seconds: number;
  /** What the timer is called while it runs, by what shows it; left out, as the notification is. */
  runningTitle?: string;
  /** What is said of it under that; left out, what the notification says. */
  runningBody?: string;
}

/** The alarm of a timer that is running. */
export interface Alarm extends PushNotification {
  /** The timer's id, which the page made. */
  id: string;
  ringsAt: Date;
}
