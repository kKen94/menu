import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { describe, expect, it, vi } from 'vitest';
import { LoadProblemComponent } from '@components';
import { CONSTANTS } from '@constants';
import type { LoadProblem } from '@models';
import { find, render, textOf } from '../support/render';

describe('Given something that did not load', () => {
  it.each(Object.keys(CONSTANTS.LOAD_PROBLEMS) as LoadProblem[])('Then %s has its own words', problem => {
    expect.assertions(1);
    const { title, text } = CONSTANTS.LOAD_PROBLEMS[problem];

    const element = render(LoadProblemComponent, { problem }).nativeElement as HTMLElement;

    expect(textOf(find(element, '[role=alert]'))).toContain(`${title} ${text}`);
  });

  it('Then the person can try again, but not while it is being tried', () => {
    expect.assertions(4);
    const retried = vi.fn<() => void>();
    const fixture = render(LoadProblemComponent, { problem: 'offline' });
    fixture.componentInstance.retry.subscribe(retried);
    const button = find(fixture.nativeElement as HTMLElement, '[data-automation=retry]');

    button.click();

    expect(retried).toHaveBeenCalledOnce();

    fixture.componentRef.setInput('retrying', true);
    fixture.detectChanges();
    button.click();

    expect(textOf(button)).toBe('Riprovo…');
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(retried).toHaveBeenCalledOnce();
  });

  it.each([true, false])('Then when there is something to show meanwhile (%s), it says so in a line', stale => {
    expect.assertions(2);

    const element = render(LoadProblemComponent, { problem: 'offline', stale }).nativeElement as HTMLElement;

    expect(textOf(element).includes('Non arrivo al server: vedi l’ultima versione caricata.')).toBe(stale);
    expect(element.querySelector(stale ? '[role=status]' : '[role=alert]')).not.toBeNull();
  });

  it('Then the line says what it means for the page, when the page has its own words for it', () => {
    expect.assertions(1);
    const consequence = 'the ticks are safe';

    const element = render(LoadProblemComponent, { problem: 'offline', stale: true, consequence })
      .nativeElement as HTMLElement;

    expect(textOf(element)).toContain('Non arrivo al server: the ticks are safe.');
  });

  describe('When the login has expired', () => {
    it.each([true, false])('Then the way out asks the server for this same page (one line: %s)', async stale => {
      expect.assertions(2);
      TestBed.configureTestingModule({
        providers: [
          provideZonelessChangeDetection(),
          provideRouter([{ path: 'ricette', component: LoadProblemComponent }]),
        ],
      });
      const harness = await RouterTestingHarness.create();
      await harness.navigateByUrl('/?first=page');
      const fixture = TestBed.createComponent(LoadProblemComponent);
      fixture.componentRef.setInput('problem', 'signed-out');
      fixture.componentRef.setInput('stale', stale);
      fixture.detectChanges();
      const link = find(fixture.nativeElement as HTMLElement, '[data-automation=sign-in]');

      expect(link.getAttribute('href')).toBe('/?first=page');
      expect(textOf(link)).toBe('Entra di nuovo');
    });

    it('Then before any page has opened it is the first one', () => {
      expect.assertions(1);

      const element = render(LoadProblemComponent, { problem: 'signed-out' }).nativeElement as HTMLElement;

      expect(find(element, '[data-automation=sign-in]').getAttribute('href')).toBe('/');
    });
  });
});
