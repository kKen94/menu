import { IsIn } from 'class-validator';
import { HOME_VALUES } from './constants.ts';

/** What came of setting the alarm of a timer. */
export class AlarmSetDto {
  /**
   * Whether Home Assistant shows the timer, and will ring for it. When it does not answer, or there is none, the
   * notifications of the api ring.
   */
  @IsIn(HOME_VALUES.ANSWERS)
  home!: (typeof HOME_VALUES.ANSWERS)[number];
}
