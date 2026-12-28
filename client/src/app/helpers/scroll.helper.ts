import { ViewportScroller } from '@angular/common';
import { DOCUMENT, ElementRef, EnvironmentInjector, Injector, afterNextRender, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, Scroll } from '@angular/router';
import { Observable, fromEvent, merge, takeUntil, timer } from 'rxjs';
import { CONSTANTS } from '@constants';
import { RESTART } from './release-tokens.helper';

/**
 * Takes a page back to the point where it was left, once it is drawn. The router does it a moment before: the page is
 * often still empty then, too short to scroll, and it would stay at its top. The first page of an app that has started
 * again by itself goes back too, which the router does not know.
 *
 * Call it where `inject()` works, as the app starts.
 */
export function scrollBackOnceDrawn(): void {
  const injector = inject(EnvironmentInjector);
  const viewport = inject(ViewportScroller);
  const view = inject(DOCUMENT).defaultView!;
  let top = inject(RESTART)?.top ?? 0;
  inject(Router).events.subscribe(event => {
    if (!(event instanceof Scroll)) return;
    const { position } = event;
    if (position !== null) afterNextRender(() => viewport.scrollToPosition(position), { injector });
    else if (top > 0) keepAt(view, top);
    top = 0;
  });
}

/**
 * Keeps a page that has just loaded at a height, while its answers arrive and fill it: it is short until then, and what
 * comes in above would push the rest down. It stops as soon as the person does something, or after a while.
 *
 * @param view - the page's window.
 * @param top - how far down it is to be, in pixels.
 */
function keepAt(view: Window, top: number): void {
  const isOver = merge(
    timer(CONSTANTS.RESTART.FILL_TIMEOUT_MS),
    ...CONSTANTS.RESTART.USE_EVENTS.map(type => fromEvent(view, type, { capture: true, passive: true })),
  );
  new Observable<void>(page => {
    const sizes = new ResizeObserver(() => page.next());
    sizes.observe(view.document.body);
    return (): void => sizes.disconnect();
  })
    .pipe(takeUntil(isOver))
    .subscribe(() => view.scrollTo({ top, behavior: 'instant' }));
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
