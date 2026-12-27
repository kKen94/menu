import { describe, expect, it } from 'vitest';
import { RatingComponent } from '@components';
import type { Rating } from '@models';
import { render, textOf } from '../support/render';

describe('Given how a recipe turned out', () => {
  it.each<[Rating, string]>([
    ['good', 'Buona'],
    ['ok', 'Ok'],
    ['redo', 'Da rifare'],
  ])('Then %s reads %s, and has a color of its own', (rating, label) => {
    expect.assertions(2);

    const element = render(RatingComponent, { rating }).nativeElement as HTMLElement;

    expect(textOf(element)).toBe(label);
    expect([element.dataset['rating'], element.classList.contains('rated')]).toEqual([rating, true]);
  });
});
