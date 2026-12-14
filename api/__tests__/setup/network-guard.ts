/**
 * The api unit tests never reach a remote host: a spec that forgot a stub would call a real service on every run, CI
 * included, and pass whatever came back.
 *
 * Every TCP and TLS client of the test process ends in `net.Socket.prototype.connect`: Node's fetch (undici),
 * node:http and node:https (supertest), WebSocket clients. This guard wraps that one method, loaded first by
 * `test.setupFiles` in vitest.config.ts. The local host (localhost, 127.0.0.0/8, ::1, 0.0.0.0, ::) and local pipes pass;
 * any other host is refused like a failed connection. A refusal while the file's tests run fails the test that opened it
 * in `afterEach`, even when the code under test swallowed the error, and fails the file at its very end as well, so a
 * test marked `fails`, skipped from inside or retried, and a connection opened in a hook or a teardown, cannot hide it.
 * A refusal while the file loads (its imports, a describe body), and in a file whose tests are all skipped, runs no hook
 * of the file, so it is raised as an unhandled rejection, which fails the run.
 *
 * Out of its reach: worker threads and child processes, which have a `net` of their own; the main Vitest process
 * (config, plugins, globalSetup); a worker-scoped fixture's teardown, which runs after the file; a connect call's own
 * `lookup` option behind the name localhost; DNS lookups and UDP. vitest.config.ts clears the proxy variables: with a
 * proxy on loopback, the only socket the guard would see is the one to the proxy.
 */
import net from 'node:net';
import { afterEach, aroundAll, beforeEach, expect } from 'vitest';

/** Where the guard keeps its state: `__tests__/architecture/network-guard.spec.ts` checks it is wired and working. */
export const NETWORK_GUARD = Symbol.for('menu.api.unit-test.network-guard');

interface BlockedConnection {
  target: string;
  /** The test that was running, or where the connection was opened when no test was. */
  where: string;
  frames: string[];
}

interface NetworkGuardState {
  /** The connections refused since the last per-test check, which consumes them. */
  blocked: BlockedConnection[];
  /** Every connection refused while the file's tests ran; only the file-level check consumes them. */
  inFile: BlockedConnection[];
  /** Whether the file-level check is wrapping the file's tests right now. */
  fileRunning: boolean;
  /** The test running right now, set and cleared by this guard's own hooks. */
  currentTest: string | undefined;
}

/**
 * The addresses of this machine: loopback, IPv4-mapped loopback, and the unspecified addresses, which connect to it
 * too. A BlockList matches every way of writing them (`0:0:0:0:0:0:0:1`, `::ffff:7f00:1`).
 */
const LOCAL_ADDRESSES = new net.BlockList();
LOCAL_ADDRESSES.addSubnet('127.0.0.0', 8, 'ipv4');
LOCAL_ADDRESSES.addAddress('0.0.0.0', 'ipv4');
LOCAL_ADDRESSES.addAddress('::1', 'ipv6');
LOCAL_ADDRESSES.addAddress('::', 'ipv6');
LOCAL_ADDRESSES.addSubnet('::ffff:127.0.0.0', 104, 'ipv6');

/**
 * Tells whether a host is this machine, by name or address.
 *
 * @param host - the host Socket#connect was given, before any DNS lookup.
 * @returns true for localhost in any case (an empty host is localhost, as Node reads it), which the hosts file answers,
 *   and for the addresses in {@link LOCAL_ADDRESSES}. Anything else Node hands to DNS as a name, which may answer with
 *   any address, so the guard refuses it: `localhost.`, `app.localhost`, an address with a final dot (`127.0.0.1.`) or
 *   in brackets (`[::1]`).
 */
function isLocalHost(host: string): boolean {
  const lower = host.toLowerCase();
  if (lower === 'localhost' || lower === '') return true;
  const family = net.isIP(lower);
  return family !== 0 && LOCAL_ADDRESSES.check(lower, family === 6 ? 'ipv6' : 'ipv4');
}

/**
 * Reads the target out of every form Socket#connect accepts.
 *
 * @param args - the arguments Socket#connect received. net.connect() passes its normalised `[options, callback]` array
 *   as the only one; tls.connect(), and so https and fetch over TLS, passes the options and a callback.
 * @returns the host and port, or the path of a Unix socket or pipe.
 */
function targetOf(args: unknown[]): { host?: string; port?: number | string; path?: string } {
  const first: unknown = Array.isArray(args[0]) ? (args[0] as unknown[])[0] : args[0];
  if (first !== null && typeof first === 'object') {
    const { host, port, path } = first as { host?: string; port?: number | string; path?: string };
    return { host: host ?? 'localhost', path, port };
  }
  // Node's own rule: a string is a pipe only when it is not a number (` 443` and `443\r` are ports).
  if (typeof first === 'string' && !(Number(first) >= 0)) return { path: first };
  return {
    host: typeof args[1] === 'string' ? args[1] : 'localhost',
    port: typeof first === 'number' || typeof first === 'string' ? first : undefined,
  };
}

/**
 * Wraps Socket#connect once per process: a second load of this file finds the state and reuses it.
 *
 * @returns the guard's state.
 */
function installGuard(): NetworkGuardState {
  const registry = globalThis as typeof globalThis & { [NETWORK_GUARD]?: NetworkGuardState };
  const existing = registry[NETWORK_GUARD];
  if (existing) return existing;

  const state: NetworkGuardState = { blocked: [], inFile: [], fileRunning: false, currentTest: undefined };
  const realConnect = net.Socket.prototype.connect;
  net.Socket.prototype.connect = function guardedConnect(this: net.Socket, ...args: unknown[]): net.Socket {
    const { host, port, path } = targetOf(args);
    if (path || isLocalHost(String(host))) return Reflect.apply(realConnect, this, args) as net.Socket;

    const target = `${String(host)}:${port ?? '?'}`;
    // fetch reaches this method from deep inside undici, some 25 frames below the code that called it: with Node's
    // default of 10 frames, the report named no line.
    const stackTraceLimit = Error.stackTraceLimit;
    Error.stackTraceLimit = 60;
    const stack = new Error().stack ?? '';
    Error.stackTraceLimit = stackTraceLimit;
    const frames = stack
      .split('\n')
      .filter(line => /\/(src|__tests__)\//.test(line))
      .filter(line => !line.includes('node_modules') && !line.includes('/__tests__/setup/network-guard.'))
      .slice(0, 3)
      .map(line => line.trim());
    if (state.fileRunning) {
      const entry = { frames, target, where: state.currentTest ?? 'a hook or a teardown' };
      state.blocked.push(entry);
      state.inFile.push(entry);
    } else {
      // Loading the file, or a file whose tests are all skipped: none of its hooks will run to report it.
      const entry = { frames, target, where: 'loading the file (an import, a describe body), or a skipped file' };
      void Promise.reject(new Error(describeBlocked([entry])));
    }

    const error = Object.assign(
      new Error(
        `Blocked by the api unit-test network guard: ${target} is not the local host (__tests__/setup/network-guard.ts).`,
      ),
      { code: 'ERR_TEST_NETWORK_BLOCKED' },
    );
    // Fail the way a refused connection does: the socket is "connecting" (writes are buffered), and the error comes on
    // the next tick, once http and undici have attached their 'error' listeners.
    (this as { connecting: boolean }).connecting = true;
    process.nextTick(() => this.destroy(error));
    return this;
  };

  registry[NETWORK_GUARD] = state;
  return state;
}

/**
 * Builds the failure message: what was blocked, where, and how to stub it instead.
 *
 * @param entries - the connections blocked since the last check.
 * @returns the message, one line per target, place and first frame.
 */
function describeBlocked(entries: BlockedConnection[]): string {
  const grouped = new Map<string, { attempts: number; entry: BlockedConnection }>();
  for (const entry of entries) {
    const key = [entry.where, entry.target, entry.frames[0] ?? ''].join('\u0000');
    const seen = grouped.get(key);
    if (seen) seen.attempts += 1;
    else grouped.set(key, { attempts: 1, entry });
  }
  const lines = [...grouped.values()].map(({ attempts, entry }) => {
    const opened = entry.frames.length ? `\n      opened from ${entry.frames.join('\n                  ')}` : '';
    const times = attempts > 1 ? ` (${attempts} attempts)` : '';
    return `  - ${entry.target}${times} in "${entry.where}"${opened}`;
  });
  return [
    'A unit test tried to reach a remote host. The api unit tests must never touch the network:',
    ...lines,
    'Stub the dependency instead of calling it:',
    "  - a service method: vi.spyOn(healthService, 'report').mockReturnValue(...)",
    "  - native fetch, a new Response per call (a body reads once): vi.spyOn(globalThis, 'fetch')",
    '    .mockImplementation(async () => new Response(...))',
    '  - an outside service: stub the integration that wraps it (integrations/), never its HTTP client',
    'The local host (localhost, 127.0.0.0/8, ::1, 0.0.0.0, ::) stays open for supertest and local test servers.',
  ].join('\n');
}

const guard = installGuard();

// Vitest leaves the last test's name in its state after the test, so the guard keeps its own: a refusal in a hook or a
// teardown is then reported as one, not as the test before it.
beforeEach(() => {
  guard.currentTest = expect.getState().currentTestName;
});

afterEach(() => {
  const refused = guard.blocked.splice(0);
  guard.currentTest = undefined;
  if (refused.length) throw new Error(describeBlocked(refused));
});

// Registered by the first setup file, so it is the outermost hook of every file that runs: it ends after every
// afterAll, beforeAll cleanup, file fixture teardown and inner aroundAll, and its error belongs to the file, which
// neither `fails`, nor a skip from inside a test, nor `retry` can rewrite. So it also reports what a test above already
// failed for.
aroundAll(async runSuite => {
  guard.fileRunning = true;
  try {
    await runSuite();
  } finally {
    guard.fileRunning = false;
  }
  const refused = guard.inFile.splice(0);
  if (refused.length) {
    throw new Error(
      `The network guard refused connections in this file; a test may have failed for them already.\n${describeBlocked(refused)}`,
    );
  }
});
