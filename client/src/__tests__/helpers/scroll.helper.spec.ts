import { ViewportScroller } from '@angular/common';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { type Event, NavigationEnd, Router, Scroll } from '@angular/router';
import { Subject } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { scrollBackOnceDrawn } from '@helpers';

const ARRIVED = new NavigationEnd(1, '/ricette', '/ricette');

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
