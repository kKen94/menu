/**
 * Where the network guard keeps its state. It is in the registry of symbols, so `architecture/network-guard.spec.ts`
 * reads the state of the guard that test.setupFiles loaded, whichever copy of a module asks.
 */
export const NETWORK_GUARD = Symbol.for('menu.api.unit-test.network-guard');
