import { type PartialMatchRouteSnapshot, UrlSegment } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { hasDay } from '@helpers';

describe('Given the address of a meal', () => {
  it.each([
    [['settimana', '2026-12-28', 'pranzo'], true],
    [['settimana', '2026-02-30', 'pranzo'], false],
    [['settimana', 'oggi', 'pranzo'], false],
    [['settimana'], false],
  ])('Then %j opens: %s', (parts, opens) => {
    expect.assertions(1);
    const segments = parts.map(part => new UrlSegment(part, {}));

    expect(hasDay({}, segments, {} as PartialMatchRouteSnapshot)).toBe(opens);
  });
});
