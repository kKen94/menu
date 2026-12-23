/**
 * Scrolls a strip of buttons sideways until its pressed one is in view, in the middle; the page itself stays where it
 * is. A strip whose pressed button is already in view does not move.
 *
 * @param strip - the strip: the parent its buttons are placed in.
 */
export function revealPressed(strip: HTMLElement): void {
  const pressed = strip.querySelector<HTMLElement>('[aria-pressed=true]');
  if (!pressed) return;
  const { offsetLeft: start, offsetWidth: width } = pressed;
  const isInView = start >= strip.scrollLeft && start + width <= strip.scrollLeft + strip.clientWidth;
  if (!isInView) strip.scrollLeft = start - (strip.clientWidth - width) / 2;
}
