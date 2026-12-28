import { describe, expect, it } from 'vitest';
import { homeAnswerOf } from '@helpers';

describe('Given what the browser kept of Home Assistant', () => {
  it.each(['taken', 'no_answer', 'not_connected'])('Then %s is read back', saved => {
    expect.assertions(1);

    expect(homeAnswerOf(saved)).toBe(saved);
  });

  it.each([[null], [''], ['true'], ['toString']])('Then %j counts as if it were not there', saved => {
    expect.assertions(1);

    expect(homeAnswerOf(saved)).toBe('not_connected');
  });
});
