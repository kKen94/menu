import { Location } from '@angular/common';
import { inject } from '@angular/core';
import { Router } from '@angular/router';

/**
 * Makes the way back of a page: to where it was opened from, at the point where that page was left. A page opened by its
 * address has nothing behind it, and goes to another one instead.
 *
 * Call it where `inject()` works, as in a component's fields.
 *
 * @param fallback - gives the address of that other page.
 * @returns goes back.
 */
export function backOr(fallback: () => string): () => void {
  const location = inject(Location);
  const router = inject(Router);
  return () => {
    const navigation = router.lastSuccessfulNavigation();
    if (navigation?.trigger === 'imperative' && navigation.previousNavigation) location.back();
    else void router.navigateByUrl(fallback());
  };
}
