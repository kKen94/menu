import { IsIn, IsOptional, IsString } from 'class-validator';
import { OUTCOME_VALUES } from './constants.ts';

/** How a recipe turned out, for the day the address says. */
export class OutcomeChangeDto {
  /** Good as it is, all right, or to do again in another way. */
  @IsIn(OUTCOME_VALUES.RATINGS)
  rating!: (typeof OUTCOME_VALUES.RATINGS)[number];

  /** A few words, such as what to change the next time; without them, the ones there before go. */
  @IsOptional()
  @IsString()
  note?: string;
}
