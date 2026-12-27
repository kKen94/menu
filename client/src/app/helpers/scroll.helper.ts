import { ViewportScroller } from '@angular/common';
import { ElementRef, EnvironmentInjector, Injector, afterNextRender, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, Scroll } from '@angular/router';

/**
 * Takes a page back to the point where it was left, once it is drawn. The router does it a moment before: the page is
 * often still empty then, too short to scroll, and it would stay at its top.
 *
 * Call it where `inject()` works, as the app starts.
 */
export function scrollBackOnceDrawn(): void {
  const injector = inject(EnvironmentInjector);
  const viewport = inject(ViewportScroller);
  inject(Router).events.subscribe(event => {
    if (!(event instanceof Scroll) || event.position === null) return;
    const { position } = event;
    afterNextRender(() => viewport.scrollToPosition(position), { injector });
  });
}

/**
 * Scrolls the page so that an element is back where it was, when something above it has grown or shrunk: some browsers do
 * it by themselves, others let it slide from under the finger. At the top of the page what has changed is in view, and
 * nothing scrolls.
 *
 * @param element - the element, drawn again.
 * @param top - where its top was in the window, in pixels.
 */
export function scrollBackTo(element: HTMLElement, top: number): void {
  const { defaultView: view } = element.ownerDocument;
  if (view && view.scrollY > 0) view.scrollBy(0, element.getBoundingClientRect().top - top);
}

/**
 * Brings a component into view when the page's address ends with its name (`#name`), with the keyboard's place on it.
 * It does it once the component is drawn, which can be long after the page has opened; and again after the router, which
 * takes a page just opened to its top.
 *
 * Call it where `inject()` works, as in the component's constructor. Its element takes the place with `tabindex="-1"`.
 *
 * @param name - the name.
 */
export function revealWhenAsked(name: string): void {
  const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  const injector = inject(Injector);
  const reveal = (): void => {
    const show = (): void => {
      element.scrollIntoView();
      element.focus({ preventScroll: true });
    };
    afterNextRender(show, { injector });
  };
  if (inject(ActivatedRoute).snapshot.fragment === name) reveal();
  inject(Router)
    .events.pipe(takeUntilDestroyed())
    .subscribe(event => {
      if (event instanceof Scroll && event.position === null && event.anchor === name) reveal();
    });
}
