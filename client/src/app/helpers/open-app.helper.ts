import { DOCUMENT, InjectionToken, inject } from '@angular/core';

/**
 * Opens another app of the phone by its address: the page stays as it is, behind it. The one place where the client
 * leaves its own, so a spec can see where to.
 */
export const OPEN_APP = new InjectionToken<(address: string) => void>('OPEN_APP', {
  factory: (): ((address: string) => void) => {
    const page = inject(DOCUMENT).defaultView!;
    return address => page.location.assign(address);
  },
});
