import type { RecipeStep, StepGroup, StepLine } from '@models';
import { durationLabelOf } from './times.helper';

/**
 * Lays the steps of a recipe out as its page shows them: by part, each with its number and whether it is done.
 *
 * @param steps - the steps, in order: the ones of a part follow each other, with the part's name.
 * @param done - the numbers of the steps done, from 1.
 * @returns the parts, in order: a single one when the recipe does not name them.
 */
export function stepGroupsOf(steps: readonly RecipeStep[], done: readonly number[]): readonly StepGroup[] {
  const current = steps.findIndex((_step, index) => !done.includes(index + 1)) + 1;
  const groups: { section: string | undefined; lines: StepLine[] }[] = [];
  for (const [index, step] of steps.entries()) {
    const number = index + 1;
    const line: StepLine = {
      number,
      step,
      duration:
        step.durationSeconds === undefined ? '' : durationLabelOf(step.durationSeconds, step.durationMaxSeconds),
      done: done.includes(number),
      current: number === current,
    };
    const group = groups.at(-1);
    if (group && group.section === step.section) group.lines.push(line);
    else groups.push({ section: step.section, lines: [line] });
  }
  return groups;
}
