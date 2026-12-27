import { IsIn, IsOptional, IsString } from 'class-validator';
import { OUTCOME_VALUES } from './constants.ts';

/** How a recipe turned out on a day it was made. */
export class OutcomeDto {
  /** The day, as `YYYY-MM-DD`. */
  @IsString()
  day!: string;

  /** Good as it is, all right, or to do again in another way. */
  @IsIn(OUTCOME_VALUES.RATINGS)
  rating!: (typeof OUTCOME_VALUES.RATINGS)[number];

  /** A few words, such as what to change the next time. */
  @IsOptional()
  @IsString()
  note?: string;
}
