import { describe, expect, it } from 'vitest';
import { minutesLabelOf } from '@helpers';
import { durationLabelOf } from '../../app/helpers/times.helper';

describe('Given a time to write', () => {
  it.each([
    [5, '5 min'],
    [60, '1 h'],
    [150, '2 h 30 min'],
  ])('Then %d minutes read %s', (minutes, label) => {
    expect.assertions(1);

    expect(minutesLabelOf(minutes)).toBe(label);
  });

  it.each([
    [30, undefined, '30 s'],
    [90, undefined, '1 min 30 s'],
    [600, 600, '10 min'],
    [480, 600, '8–10 min'],
    [45, 60, '45 s–1 min'],
    [5400, 7200, '1 h 30 min–2 h'],
  ])('Then a step of %d seconds, %s at most, reads %s', (seconds, maxSeconds, label) => {
    expect.assertions(1);

    expect(durationLabelOf(seconds, maxSeconds)).toBe(label);
  });
});
