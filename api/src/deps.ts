import type { Deps } from '@models';

let bound: Deps | undefined;

/**
 * Binds the dependencies. The modules read them through {@link deps} when they need them, not at import time, so the
 * order in which modules load does not matter.
 *
 * @param dependencies - everything in {@link Deps}.
 */
export function initDeps(dependencies: Deps): void {
  bound = dependencies;
}

/**
 * The bound dependencies.
 *
 * @returns what the entry point bound.
 * @throws Error when nothing bound them, naming the fix, instead of an `undefined` failing somewhere later.
 */
export function deps(): Deps {
  if (!bound)
    throw new Error('No dependencies bound: the entry point (server.ts, or vitest.setup.ts) calls initDeps().');
  return bound;
}
