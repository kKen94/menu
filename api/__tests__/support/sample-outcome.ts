import type { Outcome } from '@models';

/**
 * @param changes - the fields that matter to the spec.
 * @returns how a recipe turned out: all right on Sunday 20 December 2026, with a remark.
 */
export function sampleOutcome(changes: Partial<Outcome> = {}): Outcome {
  return { day: '2026-12-20', rating: 'ok', note: 'Less salt', ...changes };
}
