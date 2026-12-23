import { beforeEach, describe, expect, it } from 'vitest';
import { revealPressed } from '@helpers';

/**
 * Gives an element the sizes a browser would work out: the simulated one lays nothing out.
 *
 * @param element - the element.
 * @param sizes - its sizes, in pixels.
 */
function layOut(element: HTMLElement, sizes: Record<string, number>): void {
  for (const [name, value] of Object.entries(sizes)) Object.defineProperty(element, name, { value });
}

describe('Given a strip of buttons 200 pixels wide', () => {
  let strip: HTMLElement;

  beforeEach(() => {
    strip = document.createElement('div');
    strip.innerHTML = '<button></button><button aria-pressed="true"></button>';
    layOut(strip, { clientWidth: 200 });
  });

  it.each([
    ['past the right edge comes to the middle', 0, 300, 250],
    ['past the left edge comes to the middle', 500, 300, 250],
    ['cut by the right edge comes to the middle', 0, 150, 100],
    ['in view does not move', 20, 100, 20],
  ])('Then a pressed button %s', (_case, scrolled, start, expected) => {
    expect.assertions(1);
    strip.scrollLeft = scrolled;
    layOut(strip.querySelector('[aria-pressed]') as HTMLElement, { offsetLeft: start, offsetWidth: 100 });

    revealPressed(strip);

    expect(strip.scrollLeft).toBe(expected);
  });

  it('Then without a pressed button it does not move', () => {
    expect.assertions(1);
    strip.scrollLeft = 30;
    strip.querySelector('[aria-pressed]')?.remove();

    revealPressed(strip);

    expect(strip.scrollLeft).toBe(30);
  });
});
