import { describe, expect, it, vi } from 'vitest';
import { FilterRowComponent } from '@components';
import { render, textOf } from '../support/render';

const CHOICES = [
  { value: '', label: 'Tutte' },
  { value: 'Italy', label: 'Italy' },
  { value: 'Japan', label: 'Japan' },
];

describe('Given a filter', () => {
  it.each([
    ['none is chosen', undefined, 'Tutte'],
    ['one is chosen', 'Japan', 'Japan'],
  ])('Then when %s, one button is on', (_case, chosen, expected) => {
    expect.assertions(2);

    const element = render(FilterRowComponent, { label: 'Cucina', choices: CHOICES, chosen: chosen ?? '' })
      .nativeElement as HTMLElement;

    expect(element.querySelector('[role=group]')?.getAttribute('aria-label')).toBe('Cucina');
    expect([...element.querySelectorAll('[aria-pressed=true]')].map(textOf)).toEqual([expected]);
  });

  it('Then pressing a choice asks for it, and pressing the one that is on takes the filter off', () => {
    expect.assertions(1);
    const chosen = vi.fn<(value: string) => void>();
    const fixture = render(FilterRowComponent, { label: 'Cucina', choices: CHOICES, chosen: 'Italy' });
    fixture.componentInstance.choose.subscribe(chosen);
    const [, italy, japan] = (fixture.nativeElement as HTMLElement).querySelectorAll('button');

    japan?.click();
    italy?.click();

    expect(chosen.mock.calls).toEqual([['Japan'], ['']]);
  });

  it('Then the choice that is on comes into view, once the choices that come from the api are there', () => {
    expect.assertions(2);
    const fixture = render(FilterRowComponent, { label: 'Cucina', choices: CHOICES.slice(0, 1), chosen: 'Japan' });
    const strip = (fixture.nativeElement as HTMLElement).querySelector('button')?.parentElement as HTMLElement;
    vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockReturnValue(300);
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(100);

    expect(strip.scrollLeft).toBe(0);

    fixture.componentRef.setInput('choices', CHOICES);
    fixture.detectChanges();

    expect(strip.scrollLeft).toBe(350);
  });
});
