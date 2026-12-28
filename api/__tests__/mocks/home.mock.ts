import { TIMER_ID } from './alarm.mock.ts';
import { HOME_SECRET } from './secret.mock.ts';

/** The address of a webhook of Home Assistant. */
export const WEBHOOK = `http://home.test/api/webhook/${HOME_SECRET}`;

/** Two more, for one that takes the place of the other. */
export const FIRST_WEBHOOK = 'http://home.test/api/webhook/first';
export const SECOND_WEBHOOK = 'http://home.test/api/webhook/second';

/** Something to tell it: that a timer is not to ring any more. */
export const CANCELLED = { event: 'timer_cancelled', id: TIMER_ID } as const;
