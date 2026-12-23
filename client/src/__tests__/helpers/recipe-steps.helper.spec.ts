import { describe, expect, it } from 'vitest';
import { stepGroupsOf } from '@helpers';
import type { RecipeStep } from '@models';

const STEPS: RecipeStep[] = [
  { section: 'Pasta', kind: 'cook', text: 'Boil it.', durationSeconds: 480, durationMaxSeconds: 600 },
  { section: 'Sauce', kind: 'cook', text: 'Melt the butter.' },
  { section: 'Sauce', kind: 'taste', text: 'Enough lemon?' },
];

describe('Given the steps of a recipe', () => {
  it('Then they are grouped by part, and numbered over the whole recipe', () => {
    expect.assertions(1);

    const groups = stepGroupsOf(STEPS, []).map(({ section, lines }) => [section, lines.map(({ number }) => number)]);

    expect(groups).toEqual([
      ['Pasta', [1]],
      ['Sauce', [2, 3]],
    ]);
  });

  it('Then a recipe that does not name its parts has a single one', () => {
    expect.assertions(1);

    const groups = stepGroupsOf(
      STEPS.map(step => ({ ...step, section: undefined })),
      [],
    );

    expect(groups.map(({ section, lines }) => [section, lines.length])).toEqual([[undefined, 3]]);
  });

  it('Then each says how long it takes, when the recipe does', () => {
    expect.assertions(1);

    expect(stepGroupsOf(STEPS, []).flatMap(({ lines }) => lines.map(({ duration }) => duration))).toEqual([
      '8–10 min',
      '',
      '',
    ]);
  });

  it.each([
    ['the first, before starting', [], 1],
    ['the first one skipped, when a later one is done', [1, 3], 2],
    ['none, once all are done', [3, 1, 2], undefined],
  ])('Then the one to do now is %s', (_case, done, current) => {
    expect.assertions(2);

    const lines = stepGroupsOf(STEPS, done).flatMap(group => group.lines);

    expect(lines.filter(line => line.current).map(({ number }) => number)).toEqual(current ? [current] : []);
    expect(lines.filter(line => line.done).map(({ number }) => number)).toEqual([...done].sort());
  });
});
