/**
 * Gives the keyboard's place to an element when it has none, because the button just pressed is gone: a person who moves
 * with the keyboard, or with a screen reader, would start again from the top of the page. It leaves it where it is when
 * the person has already moved it.
 *
 * @param target - what holds, or held, the button: it takes the place without showing it, with `tabindex="-1"`.
 */
export function keepPlace(target: HTMLElement): void {
  const { activeElement, body } = target.ownerDocument;
  if (activeElement === body) target.focus({ preventScroll: true });
}
