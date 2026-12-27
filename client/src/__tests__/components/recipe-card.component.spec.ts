import { describe, expect, it } from 'vitest';
import { RecipeCardComponent } from '@components';
import { find, render, textOf } from '../support/render';
import { SAMPLE_SUMMARY } from '../support/sample-recipe';

describe('Given a recipe in a list', () => {
  it('Then its card says what it is, and opens it', () => {
    expect.assertions(4);

    const element = render(RecipeCardComponent, { recipe: SAMPLE_SUMMARY }).nativeElement as HTMLElement;

    expect(find(element, 'a').getAttribute('href')).toBe('/ricette/lemon-pasta');
    expect(textOf(element.querySelector('h2'))).toBe('Lemon pasta');
    expect(textOf(element.querySelector('p'))).toBe('Creamy without cream');
    expect([...element.querySelectorAll('.chip')].map(textOf)).toEqual(['Italy', '25 min', 'Per due']);
  });

  it('Then it says how the recipe turned out the last time, once somebody has said so', () => {
    expect.assertions(1);
    const recipe = { ...SAMPLE_SUMMARY, lastOutcome: { day: '2026-12-27', rating: 'redo' } };

    const element = render(RecipeCardComponent, { recipe }).nativeElement as HTMLElement;

    expect([...element.querySelectorAll('.chip')].map(textOf)).toEqual(['Italy', '25 min', 'Per due', 'Da rifare']);
  });

  it('Then what the recipe does not say is left out', () => {
    expect.assertions(2);
    const recipe = { ...SAMPLE_SUMMARY, subtitle: undefined, cuisine: undefined };

    const element = render(RecipeCardComponent, { recipe }).nativeElement as HTMLElement;

    expect(element.querySelectorAll('p')).toHaveLength(1);
    expect([...element.querySelectorAll('.chip')].map(textOf)).toEqual(['25 min', 'Per due']);
  });
});
