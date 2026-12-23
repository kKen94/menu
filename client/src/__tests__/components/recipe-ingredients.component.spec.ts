import { describe, expect, it, vi } from 'vitest';
import { RecipeIngredientsComponent } from '@components';
import { find, render, textOf } from '../support/render';
import { SAMPLE_RECIPE } from '../support/sample-recipe';

describe('Given the ingredients of a recipe', () => {
  it.each([
    [2, '2 porzioni', ['Pasta 180 g', 'Lemon Unwaxed 1', 'Salt to taste']],
    [1, '1 porzione', ['Pasta 90 g', 'Lemon Unwaxed 1', 'Salt to taste']],
    [6, '6 porzioni', ['Pasta 540 g', 'Lemons Unwaxed 3', 'Salt to taste']],
  ])('Then for %d servings the amounts are the ones to use', (servings, label, lines) => {
    expect.assertions(2);

    const element = render(RecipeIngredientsComponent, { recipe: SAMPLE_RECIPE, servings })
      .nativeElement as HTMLElement;

    expect(textOf(find(element, '[data-automation=servings]'))).toBe(label);
    expect([...element.querySelectorAll('[data-automation=ingredients] li')].map(textOf)).toEqual(lines);
  });

  it('Then the two buttons ask for one serving more and one fewer', () => {
    expect.assertions(1);
    const chosen = vi.fn<(servings: number) => void>();
    const fixture = render(RecipeIngredientsComponent, { recipe: SAMPLE_RECIPE, servings: 2 });
    fixture.componentInstance.servingsChange.subscribe(chosen);
    const element = fixture.nativeElement as HTMLElement;

    find(element, '[data-automation=more]').click();
    find(element, '[data-automation=fewer]').click();

    expect(chosen.mock.calls).toEqual([[3], [1]]);
  });

  it.each([
    [1, 'true', 'false'],
    [2, 'false', 'false'],
    [20, 'false', 'true'],
  ])('Then with %d servings the buttons that lead nowhere say so', (servings, fewer, more) => {
    expect.assertions(2);

    const element = render(RecipeIngredientsComponent, { recipe: SAMPLE_RECIPE, servings })
      .nativeElement as HTMLElement;

    expect(find(element, '[data-automation=fewer]').getAttribute('aria-disabled')).toBe(fewer);
    expect(find(element, '[data-automation=more]').getAttribute('aria-disabled')).toBe(more);
  });

  it('Then the tools are listed only when the recipe needs some', () => {
    expect.assertions(2);

    const fixture = render(RecipeIngredientsComponent, { recipe: SAMPLE_RECIPE, servings: 2 });
    const element = fixture.nativeElement as HTMLElement;

    expect(textOf(element)).toContain('Attrezzi');

    fixture.componentRef.setInput('recipe', { ...SAMPLE_RECIPE, equipment: [] });
    fixture.detectChanges();

    expect(textOf(element)).not.toContain('Attrezzi');
  });
});
