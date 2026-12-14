// The JIT compiler, for the framework code that Vitest loads partly compiled (the HTTP services, for one).
import '@angular/compiler';
import { getTestBed, ɵgetCleanupHook } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import { afterEach, beforeEach } from 'vitest';

// TestBed is reset around every test. @angular/core/testing registers these hooks only on a global `beforeEach` and
// `afterEach`, and vitest.config.ts runs with `globals: false`, so they are registered here, as Angular's own Vitest
// runner does. `ɵgetCleanupHook` is the export Angular keeps for it: if it went away, every run would fail here.
beforeEach(ɵgetCleanupHook(false));
afterEach(ɵgetCleanupHook(true));

getTestBed().initTestEnvironment(BrowserTestingModule, platformBrowserTesting(), {
  // Both act when a spec renders a template: component-templates.spec.ts renders every component's.
  errorOnUnknownElements: true,
  errorOnUnknownProperties: true,
  teardown: { destroyAfterEach: true },
});
