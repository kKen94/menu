import { provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ApiStatusComponent } from '@components';
import type { ApiStatus } from '@models';
import { HealthService } from '@services';

/**
 * Renders the notice for a status of the api.
 *
 * @param status - what the health facade says.
 * @returns the notice's element.
 */
async function render(status: ApiStatus): Promise<HTMLElement> {
  TestBed.configureTestingModule({
    providers: [provideZonelessChangeDetection(), { provide: HealthService, useValue: { status: signal(status) } }],
  });
  const fixture = TestBed.createComponent(ApiStatusComponent);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

describe('Given the notice that the api does not answer', () => {
  it('Then it shows when the api is down, in a live region', async () => {
    expect.assertions(2);

    const element = await render('down');

    expect(element.querySelector('[role=status] [data-automation=api-down]')?.textContent).toContain(
      'Il server non risponde',
    );
    expect(element.querySelector('[role=status]')).not.toBeNull();
  });

  it.each<ApiStatus>(['unknown', 'up'])(
    'Then it is hidden while the api is %s, and its live region is there',
    async status => {
      expect.assertions(2);

      const element = await render(status);

      expect(element.querySelector('[data-automation=api-down]')).toBeNull();
      expect(element.querySelector('[role=status]')).not.toBeNull();
    },
  );
});
