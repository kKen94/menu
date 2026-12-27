import { describe, expect, it } from 'vitest';
import { recipeFactsOf, recipeHeaderOf } from '@helpers';
import { SAMPLE_SUMMARY } from '../support/sample-recipe';

describe('Given a recipe in a list', () => {
  it('Then its facts are where it is from, when it says so, and how long it takes', () => {
    expect.assertions(2);

    expect(recipeFactsOf(SAMPLE_SUMMARY)).toEqual(['Italy', '25 min']);
    expect(recipeFactsOf({ ...SAMPLE_SUMMARY, cuisine: undefined, totalMinutes: 90 })).toEqual(['1 h 30 min']);
  });
});

describe('Given the top of a recipe', () => {
  it('Then it says what the recipe is, in words', () => {
    expect.assertions(1);

    expect(
      recipeHeaderOf({ ...SAMPLE_SUMMARY, lastOutcome: { day: '2026-12-26', rating: 'redo' } }, '2026-12-27'),
    ).toEqual({
      title: 'Lemon pasta',
      subtitle: 'Creamy without cream',
      tags: 'First course · Pasta',
      facts: ['Italy', '25 min', 'Allena: tecnica, gusto'],
      track: 'Linea della tradizione',
      last: { day: '2026-12-26', label: 'ieri', rating: 'redo' },
    });
  });

  it('Then what the recipe does not say is left out', () => {
    expect.assertions(1);
    const { subtitle, cuisine, track, ...rest } = SAMPLE_SUMMARY;

    const { facts, tags, ...others } = recipeHeaderOf({ ...rest, tags: [] }, '2026-12-27');

    expect([facts, tags, others.subtitle, others.track, others.last, subtitle, cuisine, track].slice(0, 5)).toEqual([
      ['25 min', 'Allena: tecnica, gusto'],
      '',
      undefined,
      undefined,
      undefined,
    ]);
  });
});
