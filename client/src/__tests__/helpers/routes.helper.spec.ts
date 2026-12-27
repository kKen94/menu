import { type PartialMatchRouteSnapshot, UrlSegment } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { hasDay, sectionOf } from '@helpers';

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

describe('Given an address of the app', () => {
  it.each([
    ['/settimana', '/settimana'],
    ['/settimana?dal=2026-12-28', '/settimana'],
    ['/ricette?cerca=pesce#fine', '/ricette'],
    ['/ricette/lemon-pasta?porzioni=2', undefined],
    ['/settimana/2026-12-28/pranzo', undefined],
    ['/', undefined],
  ])('Then %s opens the section %s', (url, section) => {
    expect.assertions(1);

    expect(sectionOf(url)).toBe(section);
  });
});
