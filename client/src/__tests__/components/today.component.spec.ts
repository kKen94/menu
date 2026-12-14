import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { CLOCK } from '@helpers';
import { TodayComponent } from '../../app/components/views/today/today.component';

describe('Given the page Oggi', () => {
  it('Then it shows the day in Rome, and the next one when the page comes back into view after midnight', async () => {
    expect.assertions(2);
    // 23:59 in Rome, already the 15th in the zone the tests run in.
    let now = new Date('2026-12-14T22:59:00Z');
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), { provide: CLOCK, useValue: (): Date => now }],
    });
    const fixture = TestBed.createComponent(TodayComponent);
    await fixture.whenStable();
    const day = (): string | undefined =>
      (fixture.nativeElement as HTMLElement).querySelector('[data-automation=today-day]')?.textContent.trim();

    expect(day()).toBe('lunedì 14 dicembre');

    now = new Date('2026-12-15T07:30:00Z');
    document.dispatchEvent(new Event('visibilitychange'));
    await fixture.whenStable();

    expect(day()).toBe('martedì 15 dicembre');
  });
});
