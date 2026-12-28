/**
 * The api unit tests never reach a remote host: a spec that forgot a stub would call a real service on every run, CI
 * included, and pass whatever came back.
 *
 * Every TCP and TLS client of the test process ends in `net.Socket.prototype.connect`: Node's fetch (undici), node:http
 * and node:https (supertest), WebSocket clients. This guard wraps that one method (support/network-guard.ts), loaded
 * first by `test.setupFiles` in vitest.config.ts. The local host (localhost, 127.0.0.0/8, ::1, 0.0.0.0, ::) and local
 * pipes pass; any other host is refused like a failed connection. A refusal while the file's tests run fails the test
 * that opened it in `afterEach`, even when the code under test swallowed the error, and fails the file at its very end
 * as well, so a test marked `fails`, skipped from inside or retried, and a connection opened in a hook or a teardown,
 * cannot hide it. A refusal while the file loads (its imports, a describe body), and in a file whose tests are all
 * skipped, runs no hook of the file, so it is raised as an unhandled rejection, which fails the run.
 *
 * Out of its reach: worker threads and child processes, which have a `net` of their own; the main Vitest process
 * (config, plugins, globalSetup); a worker-scoped fixture's teardown, which runs after the file; a connect call's own
 * `lookup` option behind the name localhost; DNS lookups and UDP. vitest.config.ts clears the proxy variables: with a
 * proxy on loopback, the only socket the guard would see is the one to the proxy.
 */
import { afterEach, aroundAll, beforeEach, expect } from 'vitest';
import { describeBlocked, installGuard } from '../support/network-guard.ts';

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
