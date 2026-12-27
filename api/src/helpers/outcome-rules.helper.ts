import type { FieldProblem, Outcome } from '@models';
import { dayProblems } from './days.helper.ts';
import { blankProblems } from './field-problems.helper.ts';

/**
 * Checks how a recipe is said to have turned out.
 *
 * @param outcome - how it turned out, and the day.
 * @param today - today, in Rome: nobody knows yet how a dish of tomorrow turns out.
 * @returns every field that breaks a rule; empty when there is none.
 */
export function outcomeProblems({ day, note }: Outcome, today: string): FieldProblem[] {
  const notADay = dayProblems('day', day);
  const isToCome = notADay.length === 0 && day > today;
  return [
    ...notADay,
    ...(isToCome ? [{ field: 'day', problem: `is ${day}, which is still to come: today is ${today}` }] : []),
    ...blankProblems('note', note),
  ];
}
