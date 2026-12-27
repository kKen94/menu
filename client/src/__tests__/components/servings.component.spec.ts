import { describe, expect, it, vi } from 'vitest';
import { ServingsComponent } from '@components';
import { find, render, textOf } from '../support/render';

describe('Given the choice of the servings', () => {
  it.each([
    [1, '1 porzione', 'true', 'false', [2]],
    [2, '2 porzioni', 'false', 'false', [1, 3]],
    [20, '20 porzioni', 'false', 'true', [19]],
  ])('Then with %d it reads %s, and asks only for what there can be', (servings, label, fewer, more, asked) => {
    expect.assertions(4);
    const chosen = vi.fn<(servings: number) => void>();
    const fixture = render(ServingsComponent, { servings });
    fixture.componentInstance.servingsChange.subscribe(chosen);
    const element = fixture.nativeElement as HTMLElement;

    find(element, '[data-automation=fewer]').click();
    find(element, '[data-automation=more]').click();

    expect(textOf(find(element, '[data-automation=servings]'))).toBe(label);
    expect(find(element, '[data-automation=fewer]').getAttribute('aria-disabled')).toBe(fewer);
    expect(find(element, '[data-automation=more]').getAttribute('aria-disabled')).toBe(more);
    expect(chosen.mock.calls.flat()).toEqual(asked);
  });
});
