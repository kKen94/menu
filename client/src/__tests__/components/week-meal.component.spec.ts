import type { ComponentFixture } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { WeekMealComponent } from '@components';
import { mealCardOf } from '@helpers';
import { find, render, textOf } from '../support/render';
import { dish, planned } from '../support/sample-plan';

const DINNER = mealCardOf(
  { day: '2026-12-29', meal: 'dinner' },
  planned(3, dish('lemon-pasta'), dish('green-salad'), dish('apple-pie')),
);
const LUNCH = mealCardOf({ day: '2026-12-29', meal: 'lunch' });

const elementOf = (fixture: ComponentFixture<WeekMealComponent>): HTMLElement => fixture.nativeElement as HTMLElement;
const linksOf = (element: HTMLElement): string[][] =>
  [...element.querySelectorAll('a')].map(link => [textOf(link), link.getAttribute('href') ?? '']);

describe('Given a meal of the week', () => {
  it('Then it leads to its recipes for the servings it has, and to its page', () => {
    expect.assertions(3);

    const element = elementOf(render(WeekMealComponent, { meal: DINNER }));

    expect(textOf(element)).toBe('Cena Lemon pasta Italy · 25 min · per 3 + Green salad + Apple pie Cambia');
    expect(linksOf(element)).toEqual([
      ['Lemon pasta Italy · 25 min · per 3', '/ricette/lemon-pasta?porzioni=3'],
      ['+ Green salad', '/ricette/green-salad?porzioni=3'],
      ['+ Apple pie', '/ricette/apple-pie?porzioni=3'],
      ['Cambia', '/settimana/2026-12-29/cena'],
    ]);
    expect(find(element, '[data-automation=edit]').getAttribute('aria-label')).toBe(
      'Cambia la cena di martedì 29 dicembre',
    );
  });

  it('Then one with nothing planned can only be filled', () => {
    expect.assertions(3);

    const element = elementOf(render(WeekMealComponent, { meal: LUNCH }));

    expect(linksOf(element)).toEqual([['Aggiungi', '/settimana/2026-12-29/pranzo']]);
    expect(find(element, '[data-automation=fill]').getAttribute('aria-label')).toBe(
      'Aggiungi il pranzo di martedì 29 dicembre',
    );
    expect(element.querySelector('button')).toBeNull();
  });

  it('Then one of a day that is over says what there was, and does not move', () => {
    expect.assertions(2);

    const element = elementOf(render(WeekMealComponent, { meal: DINNER, isPast: true }));

    // Its recipes open on the day they were made.
    expect(linksOf(element)).toEqual([
      ['Lemon pasta', '/ricette/lemon-pasta?porzioni=3&giorno=2026-12-29'],
      ['+ Green salad', '/ricette/green-salad?porzioni=3&giorno=2026-12-29'],
      ['+ Apple pie', '/ricette/apple-pie?porzioni=3&giorno=2026-12-29'],
    ]);
    expect(element.querySelector('button')).toBeNull();
  });

  it.each([
    ['of a day that is over', true, 'Cena Lemon pasta Buona'],
    ['of today', false, 'Cena Lemon pasta Italy · 25 min · per 3 Buona Cambia'],
  ])('Then one %s says how its main dish turned out', (_case, isPast, text) => {
    expect.assertions(1);
    const outcome = { day: '2026-12-29', rating: 'good' } as const;
    const meal = mealCardOf({ day: '2026-12-29', meal: 'dinner' }, planned(3, dish('lemon-pasta', { outcome })));

    expect(textOf(elementOf(render(WeekMealComponent, { meal, isPast })))).toBe(text);
  });

  it('Then its button moves it, and says when it is the one being moved', () => {
    expect.assertions(4);
    const moved = vi.fn<() => void>();
    const fixture = render(WeekMealComponent, { meal: DINNER });
    fixture.componentInstance.move.subscribe(moved);
    const button = find(elementOf(fixture), '[data-automation=move]');

    expect([button.getAttribute('aria-label'), button.getAttribute('aria-pressed')]).toEqual([
      'Sposta la cena di martedì 29 dicembre',
      'false',
    ]);

    button.click();

    expect(moved).toHaveBeenCalledOnce();

    fixture.componentRef.setInput('isPicked', true);
    fixture.detectChanges();

    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(find(elementOf(fixture), '[data-automation=meal]').classList.contains('ring-3')).toBe(true);
  });

  it.each([
    ['one with a dish', DINNER, 'la cena di martedì 29 dicembre, al posto di Lemon pasta'],
    ['one with nothing planned', LUNCH, 'il pranzo di martedì 29 dicembre'],
  ])('Then while something looks for its place, %s is that place, and nothing else', (_case, meal, label) => {
    expect.assertions(4);
    const chosen = vi.fn<() => void>();
    const fixture = render(WeekMealComponent, { meal, isTarget: true });
    fixture.componentInstance.choose.subscribe(chosen);
    const element = elementOf(fixture);
    const target = find(element, '[data-automation=target]');

    target.click();

    expect(target.getAttribute('aria-label')).toBe(label);
    expect(chosen).toHaveBeenCalledOnce();
    expect(element.querySelector('[data-automation=move], [data-automation=fill]')).toBeNull();
    // What is under the button keeps its size, and nothing in it can be reached.
    expect([...element.querySelectorAll('a')].every(link => link.closest('[inert]'))).toBe(true);
  });
});
