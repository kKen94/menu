/// <reference types="vite/client" />
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { type Type, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { describe, expect, it } from 'vitest';
import { COMPONENT_INPUTS } from '../mocks/component-inputs.mock';

/**
 * Whether an export is a component: Angular compiles a component's metadata into `ɵcmp`.
 *
 * @param value - an export of a component file.
 * @returns whether it is a component class.
 */
function isComponent(value: unknown): value is Type<unknown> {
  return typeof value === 'function' && 'ɵcmp' in value;
}

describe('Given every component of the app', () => {
  // Found by their file names, so a new one is rendered here without being listed.
  const files = import.meta.glob<Record<string, unknown>>('../../app/**/*.component.ts', { eager: true });
  const components = Object.entries(files).flatMap(([file, exports]) =>
    Object.values(exports)
      .filter(isComponent)
      .map(component => [component.name, file, component] as const),
  );

  it('Then the search found them', () => {
    expect.assertions(1);

    expect(components.length).toBeGreaterThan(5);
  });

  it.each(components)(
    'Then the template of %s renders, with no unknown element or property',
    (name, _file, component) => {
      expect.assertions(1);
      TestBed.configureTestingModule({
        providers: [
          provideZonelessChangeDetection(),
          provideRouter([]),
          provideHttpClient(),
          provideHttpClientTesting(),
          provideServiceWorker('service-worker.js', { enabled: false }),
        ],
      });

      const fixture = TestBed.createComponent(component);
      for (const [input, value] of Object.entries(COMPONENT_INPUTS[name] ?? {}))
        fixture.componentRef.setInput(input, value);
      // Drawn once, without waiting for the api: the pages that ask it for something say that they are loading.
      fixture.detectChanges();

      expect((fixture.nativeElement as HTMLElement).innerHTML).not.toBe('');
    },
  );
});
