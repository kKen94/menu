import { describe, expect, it } from 'vitest';
import { servingsIn } from '@helpers';

describe('Given the servings in the address of a recipe', () => {
  it.each([
    ['1', 1],
    ['20', 20],
    ['0', undefined],
    ['21', undefined],
    ['2.5', undefined],
    ['two', undefined],
    ['', undefined],
    [['2', '3'], undefined],
    [undefined, undefined],
  ])('Then %j reads as %s', (value, servings) => {
    expect.assertions(1);

    expect(servingsIn(value)).toBe(servings);
  });
});
