import { describe, expect, it } from 'vitest';
import { cookingsOf, recentCookingsOf } from '@helpers';

describe('Given what the browser kept of the cooking', () => {
  it('Then what the app wrote is read back', () => {
    expect.assertions(1);
    const kept = { soup: { at: 1, done: [1, 2] }, pie: { at: 2, servings: 4, done: [] } };

    expect(cookingsOf(JSON.stringify(kept))).toEqual(kept);
  });

  it.each([
    ['nothing', null],
    ['a text that is not JSON', '{"soup":'],
    ['a value that is not an object', '3'],
    ['null', 'null'],
    ['a recipe that is not an object', '{"soup":1,"pie":null}'],
    ['a recipe without its time', '{"soup":{"done":[1]}}'],
    ['steps that are not a list', '{"soup":{"at":1,"done":"1"}}'],
    ['steps that are not numbers', '{"soup":{"at":1,"done":["1"]}}'],
    ['servings that are not a number', '{"soup":{"at":1,"done":[],"servings":"2"}}'],
    ['no servings', '{"soup":{"at":1,"done":[],"servings":0}}'],
    ['more servings than there can be', '{"soup":{"at":1,"done":[],"servings":21}}'],
  ])('Then %s counts as nothing kept', (_case, saved) => {
    expect.assertions(1);

    expect(cookingsOf(saved)).toEqual({});
  });

  it('Then what is not as the app writes it does not take the rest away', () => {
    expect.assertions(1);

    expect(cookingsOf('{"soup":{"at":"now"},"pie":{"at":2,"done":[1]}}')).toEqual({ pie: { at: 2, done: [1] } });
  });
});

describe('Given recipes cooked at different times', () => {
  it('Then the ones nobody touched for twelve hours go', () => {
    expect.assertions(1);
    const now = new Date('2026-12-14T20:00:00Z');
    const lunch = { at: Date.parse('2026-12-14T08:00:01Z'), done: [1] };
    const yesterday = { at: Date.parse('2026-12-14T08:00:00Z'), done: [1] };

    expect(recentCookingsOf({ lunch, yesterday }, now)).toEqual({ lunch });
  });
});
