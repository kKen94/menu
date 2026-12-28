import { describe, expect, it, vi } from 'vitest';
import { RecipeStepsComponent } from '@components';
import type { StepLine } from '@models';
import { SAMPLE_RECIPE } from '../mocks/recipe.mock';
import { TIMER_LINE } from '../mocks/timer.mock';
import { find, render, textOf } from '../support/render';

describe('Given the steps of a recipe', () => {
  it('Then each says its heat, its time and the sign that says to go on, when it has them', () => {
    expect.assertions(1);

    const element = render(RecipeStepsComponent, { steps: SAMPLE_RECIPE.steps, done: [] }).nativeElement as HTMLElement;

    expect([...element.querySelectorAll('li')].map(textOf)).toEqual([
      'Livello 9 poi 6 8 min Boil the pasta.',
      'Melt the butter. Vai avanti quando it stops foaming',
      'Assaggia Is there enough lemon?',
    ]);
  });

  it('Then the heat is drawn too: a bar for each level of the hob, the ones in use in color', () => {
    expect.assertions(2);

    const element = render(RecipeStepsComponent, { steps: [{ ...SAMPLE_RECIPE.steps[0], heatLevel: 6 }], done: [] })
      .nativeElement as HTMLElement;
    const bars = [...element.querySelectorAll('menu-heat-level [aria-hidden] > span')];

    expect(bars).toHaveLength(9);
    expect(bars.filter(bar => bar.classList.contains('bg-accent'))).toHaveLength(6);
  });

  it('Then the parts have a title, and their numbers follow on', () => {
    expect.assertions(2);

    const element = render(RecipeStepsComponent, { steps: SAMPLE_RECIPE.steps, done: [] }).nativeElement as HTMLElement;

    expect([...element.querySelectorAll('h3')].map(textOf)).toEqual(['Pasta', 'Sauce']);
    expect([...element.querySelectorAll('ol')].map(list => list.start)).toEqual([1, 2]);
  });

  it('Then a recipe with a single part shows no title for it', () => {
    expect.assertions(1);

    const element = render(RecipeStepsComponent, { steps: SAMPLE_RECIPE.steps.slice(1), done: [] })
      .nativeElement as HTMLElement;

    expect(element.querySelector('h3')).toBeNull();
  });

  it('Then the ones done are counted and ticked, and the one to do now stands out', () => {
    expect.assertions(3);

    const element = render(RecipeStepsComponent, { steps: SAMPLE_RECIPE.steps, done: [1] })
      .nativeElement as HTMLElement;

    expect(textOf(find(element, '[data-automation=steps-done]'))).toBe('1 di 3 fatti');
    expect(element.querySelector('[aria-pressed=true]')?.getAttribute('aria-label')).toBe('Passo 1 fatto');
    expect([...element.querySelectorAll('li')].map(step => step.classList.contains('border-accent'))).toEqual([
      false,
      true,
      false,
    ]);
  });

  it('Then pressing a tick asks to change that step', () => {
    expect.assertions(1);
    const toggled = vi.fn<(step: number) => void>();
    const fixture = render(RecipeStepsComponent, { steps: SAMPLE_RECIPE.steps, done: [] });
    fixture.componentInstance.toggleStep.subscribe(toggled);

    find(fixture.nativeElement as HTMLElement, '[aria-label="Passo 2 fatto"]').click();

    expect(toggled).toHaveBeenCalledExactlyOnceWith(2);
  });

  describe('When a step takes some time', () => {
    it('Then pressing the time asks for its timer', () => {
      expect.assertions(3);
      const started = vi.fn<(line: StepLine) => void>();
      const fixture = render(RecipeStepsComponent, { steps: SAMPLE_RECIPE.steps, done: [] });
      fixture.componentInstance.startTimer.subscribe(started);
      const button = find(fixture.nativeElement as HTMLElement, '[data-automation=step-timer]');

      expect(button.getAttribute('aria-label')).toBe('8 min, avvia il timer');
      expect(button.getAttribute('aria-disabled')).toBeNull();

      button.click();

      expect(started).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ number: 1, step: SAMPLE_RECIPE.steps[0] }),
      );
    });

    it('Then with its timer going it shows the time left, and another press asks for nothing', () => {
      expect.assertions(4);
      const started = vi.fn<(line: StepLine) => void>();
      const fixture = render(RecipeStepsComponent, { steps: SAMPLE_RECIPE.steps, done: [], timers: { 1: TIMER_LINE } });
      fixture.componentInstance.startTimer.subscribe(started);
      const button = find(fixture.nativeElement as HTMLElement, '[data-automation=step-timer]');

      expect(textOf(button)).toBe('7:59');
      expect(button.getAttribute('aria-label')).toBe('8 min, timer avviato');
      expect(button.getAttribute('aria-disabled')).toBe('true');

      button.click();

      expect(started).not.toHaveBeenCalled();
    });
  });

  describe('When every step is done', () => {
    it('Then the person can start again, and the keyboard goes back to the first step', () => {
      expect.assertions(3);
      const restarted = vi.fn<() => void>();
      const fixture = render(RecipeStepsComponent, { steps: SAMPLE_RECIPE.steps, done: [1, 2] });
      fixture.componentInstance.restart.subscribe(restarted);
      const element = fixture.nativeElement as HTMLElement;

      expect(element.querySelector('[data-automation=restart]')).toBeNull();

      fixture.componentRef.setInput('done', [1, 2, 3]);
      fixture.detectChanges();
      find(element, '[data-automation=restart]').click();

      expect(restarted).toHaveBeenCalledOnce();
      expect(document.activeElement?.getAttribute('aria-label')).toBe('Passo 1 fatto');
    });
  });
});
