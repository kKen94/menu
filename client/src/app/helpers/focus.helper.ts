import { DestroyRef, Injector, afterNextRender, inject } from '@angular/core';

/**
 * Makes what keeps the keyboard's place when the button just pressed goes away: a person who moves with the keyboard, or
 * with a screen reader, would start again from the top of the page. The part of the page that held the button takes the
 * place, once the page is drawn again, unless the person has already moved it.
 *
 * The answer to a press can come when the person has left the page: then there is no place to keep.
 *
 * Call it where `inject()` works, as in a component's fields.
 *
 * @param part - gives the part of the page that holds, or held, the button; nothing when the page has none by then. It
 *   takes the place without showing it, with `tabindex="-1"`.
 * @returns keeps the place.
 */
export function placeKeeper(part: () => HTMLElement | undefined): () => void {
  const page = inject(DestroyRef);
  const injector = inject(Injector);
  return () => {
    if (page.destroyed) return;
    afterNextRender(
      () => {
        const target = part();
        if (target && target.ownerDocument.activeElement === target.ownerDocument.body) {
          target.focus({ preventScroll: true });
        }
      },
      { injector },
    );
  };
}
