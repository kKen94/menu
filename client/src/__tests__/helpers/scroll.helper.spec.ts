import { ViewportScroller } from '@angular/common';
import { ChangeDetectionStrategy, Component, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, type Event, NavigationEnd, Router, Scroll } from '@angular/router';
import { Subject } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { revealWhenAsked, scrollBackOnceDrawn, scrollBackTo } from '@helpers';

const ARRIVED = new NavigationEnd(1, '/ricette', '/ricette');

/** A part of a page that an address can lead to. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { tabindex: '-1' },
  selector: 'menu-part',
  template: 'A part of the page',
})
class PartComponent {
  constructor() {
    revealWhenAsked('part');
  }
}

describe('Given a page the person comes back to', () => {
  const scrollToPosition = vi.fn<ViewportScroller['scrollToPosition']>();
  let events: Subject<Event>;

  beforeEach(() => {
    events = new Subject();
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        { provide: Router, useValue: { events } },
        { provide: ViewportScroller, useValue: { scrollToPosition } },
      ],
    });
    TestBed.runInInjectionContext(scrollBackOnceDrawn);
  });

  it('Then it goes to the point where it was left once it is drawn, and not before', () => {
    expect.assertions(2);

    events.next(new Scroll(ARRIVED, [0, 640], null));

    expect(scrollToPosition).not.toHaveBeenCalled();

    TestBed.tick();

    expect(scrollToPosition).toHaveBeenCalledExactlyOnceWith([0, 640]);
  });

  it('Then a page opened for the first time, and any other event, moves nothing', () => {
    expect.assertions(1);

    events.next(ARRIVED);
    events.next(new Scroll(ARRIVED, null, null));
    TestBed.tick();

    expect(scrollToPosition).not.toHaveBeenCalled();
  });
});

describe('Given an element that something above it has pushed away', () => {
  it.each([
    ['down the page, it is back where it was', 900, [[0, 190]]],
    ['at the top of the page, nothing scrolls: what has changed is in view', 0, []],
  ])('Then %s', (_case, scrollY, scrolls) => {
    expect.assertions(1);
    const element = document.createElement('button');
    vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 590, 300, 60));
    vi.spyOn(window, 'scrollY', 'get').mockReturnValue(scrollY);
    const scrollBy = vi.spyOn(window, 'scrollBy').mockReturnValue();

    scrollBackTo(element, 400);

    expect(scrollBy.mock.calls).toEqual(scrolls);
  });

  it('Then in a document without a window nothing happens', () => {
    expect.assertions(1);
    const element = document.implementation.createHTMLDocument().createElement('button');

    expect(() => scrollBackTo(element, 400)).not.toThrow();
  });
});

describe('Given a part of a page that an address can lead to', () => {
  let events: Subject<Event>;
  const scrollIntoView = vi.fn<Element['scrollIntoView']>();

  /**
   * Opens the page that has the part.
   *
   * @param fragment - how the page's address ends.
   * @returns the part's element, already drawn.
   */
  const openPart = (fragment: string | null): HTMLElement => {
    events = new Subject();
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        { provide: ActivatedRoute, useValue: { snapshot: { fragment } } },
        { provide: Router, useValue: { events } },
      ],
    });
    const element = TestBed.createComponent(PartComponent).nativeElement as HTMLElement;
    document.body.append(element);
    TestBed.tick();
    return element;
  };

  beforeEach(() => {
    // The simulated browser lays nothing out, so it does not know how to scroll.
    Element.prototype.scrollIntoView = scrollIntoView;
  });

  it('Then an address that ends with its name opens the page on it, and the keyboard is there', () => {
    expect.assertions(2);

    const part = openPart('part');

    expect(scrollIntoView.mock.contexts).toEqual([part]);
    expect(document.activeElement).toBe(part);
  });

  it('Then it is shown again after the router has taken the page to its top', () => {
    expect.assertions(1);
    openPart('part');

    events.next(new Scroll(ARRIVED, null, 'part'));
    TestBed.tick();

    expect(scrollIntoView).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['another address', null, new Scroll(ARRIVED, null, null)],
    ['the name of another part', 'top', new Scroll(ARRIVED, null, 'top')],
    ['a page the person comes back to', null, new Scroll(ARRIVED, [0, 640], 'part')],
    ['any other event', null, ARRIVED],
  ])('Then %s moves nothing', (_case, fragment, event) => {
    expect.assertions(1);
    openPart(fragment);

    events.next(event);
    TestBed.tick();

    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});
