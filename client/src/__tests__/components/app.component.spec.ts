import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { describe, expect, it } from 'vitest';
import { AppComponent } from '../../app/app.component';
import { APP_ROUTES } from '../../app/app.routes';

/**
 * Renders the shell and opens a page.
 *
 * @param url - the page to open.
 * @returns the shell's element.
 */
async function renderAt(url: string): Promise<HTMLElement> {
  TestBed.configureTestingModule({
    providers: [
      provideZonelessChangeDetection(),
      provideRouter(APP_ROUTES),
      provideHttpClient(),
      provideHttpClientTesting(),
      provideServiceWorker('service-worker.js', { enabled: false }),
    ],
  });
  const fixture = TestBed.createComponent(AppComponent);
  await TestBed.inject(Router).navigateByUrl(url);
  // Not until the app is stable: the page that opens waits for the api, and here nobody answers for it.
  fixture.detectChanges();
  await new Promise(resolve => setTimeout(resolve));
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

/**
 * Reads the links of a navigation bar.
 *
 * @param nav - the bar.
 * @returns each link's text, with its `aria-current`.
 */
function linksOf(nav: Element | null): [string, string | null][] {
  return [...(nav?.querySelectorAll('a') ?? [])].map(link => [
    link.textContent.trim(),
    link.getAttribute('aria-current'),
  ]);
}

describe('Given the shell', () => {
  it('Then the header and the bar at the bottom list the sections, and mark the page open', async () => {
    expect.assertions(2);

    const element = await renderAt('/settimana');
    const expected = [
      ['Oggi', null],
      ['Settimana', 'page'],
      ['Spesa', null],
      ['Ricette', null],
    ];

    expect(linksOf(element.querySelector('header nav'))).toEqual(expected);
    expect(linksOf(element.querySelector('menu-tab-bar nav'))).toEqual(expected);
  });

  it('Then the logo leads to Oggi, and says so', async () => {
    expect.assertions(2);

    const logo = (await renderAt('/spesa')).querySelector('header > div > a');

    expect(logo?.getAttribute('href')).toBe('/oggi');
    expect(logo?.getAttribute('aria-label')).toBe('Menu, vai a oggi');
  });

  it.each([
    ['/impostazioni', 'page'],
    ['/spesa', null],
  ])('Then the settings are one press away, and on %s their link says %s', async (url, current) => {
    expect.assertions(3);

    const link = (await renderAt(url)).querySelector('header [data-automation=settings]');

    expect(link?.getAttribute('href')).toBe('/impostazioni');
    expect(link?.getAttribute('aria-label')).toBe('Impostazioni');
    expect(link?.getAttribute('aria-current')).toBe(current);
  });

  it('Then the timers are after the page, whichever it is, and before the bar at the bottom', async () => {
    expect.assertions(1);

    const element = await renderAt('/spesa');

    expect([...element.children].map(({ localName }) => localName)).toEqual([
      'header',
      'main',
      'menu-timer-dock',
      'menu-tab-bar',
    ]);
  });

  it('Then the page opens inside <main>', async () => {
    expect.assertions(1);

    const element = await renderAt('/spesa');

    expect(element.querySelector('main h1')?.textContent).toBe('Spesa');
  });
});
