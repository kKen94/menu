import type { AlarmSetDto } from 'dto';

/**
 * What Home Assistant made of a timer: it has it, and rings when it ends (`taken`), it did not say so in time
 * (`no_answer`), or there is none (`not_connected`). In the last two the notifications of the app ring.
 */
export type HomeAnswer = AlarmSetDto['home'];
