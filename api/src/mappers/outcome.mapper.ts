import { OutcomeDto } from 'dto';
import type { Outcome } from '@models';

/**
 * Turns how a recipe turned out into the dto the client reads.
 *
 * @param outcome - how it turned out.
 * @returns the dto.
 */
export function toOutcomeDto(outcome: Outcome): OutcomeDto {
  return Object.assign(new OutcomeDto(), {
    day: outcome.day,
    rating: outcome.rating,
    note: outcome.note ?? undefined,
  } satisfies OutcomeDto);
}
