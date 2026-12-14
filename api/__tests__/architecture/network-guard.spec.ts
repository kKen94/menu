import net from 'node:net';
import { describe, expect, it } from 'vitest';
import vitestConfig from '../../vitest.config.ts';

// The key the network guard (__tests__/setup/network-guard.ts) registers its state under. Read through Symbol.for, so
// the spec checks the guard test.setupFiles loaded, not a second copy imported here.
const NETWORK_GUARD = Symbol.for('menu.api.unit-test.network-guard');

interface GuardState {
  blocked: { target: string }[];
  inFile: { target: string }[];
  fileRunning: boolean;
}

const guardState = (): GuardState | undefined => (globalThis as Record<symbol, GuardState | undefined>)[NETWORK_GUARD];

/**
 * Takes out of both of the guard's lists the connections a test opened on purpose, so neither its per-test check nor
 * its file-level check fails this file for them.
 *
 * @param state - the guard's state.
 * @returns the targets taken out, in order.
 */
const consumeBlocked = (state: GuardState | undefined): string[] => {
  const taken = state?.blocked.splice(0) ?? [];
  if (state) state.inFile = state.inFile.filter(entry => !taken.includes(entry));
  return taken.map(entry => entry.target);
};

/**
 * Opens a connection and says whether it went through.
 *
 * @param connect - opens the socket.
 * @returns the error code when the connection failed, `'connected'` when it went through.
 */
const outcomeOf = (connect: () => net.Socket): Promise<string> =>
  new Promise(resolve => {
    const socket = connect();
    socket.on('connect', () => {
      socket.destroy();
      resolve('connected');
    });
    socket.on('error', (error: NodeJS.ErrnoException) => resolve(error.code ?? error.message));
  });

describe('Given the network guard of the api unit tests', () => {
  // The file-level check is what a test marked `fails`, skipped from inside or retried cannot rewrite; it only works
  // from the first setup file, where nothing loaded before it can open a connection.
  it('Then the guard is the first setup file, and its file-level check wraps the running tests', () => {
    expect.assertions(2);

    expect(vitestConfig.test?.setupFiles?.[0]).toBe('./__tests__/setup/network-guard.ts');
    expect(guardState()?.fileRunning, 'the outermost aroundAll of network-guard.ts must be running').toBe(true);
  });

  it('Then a connection to a non-loopback address is refused and recorded', async () => {
    expect.assertions(3);
    expect(guardState(), 'the network guard must be loaded by test.setupFiles in vitest.config.ts').toBeDefined();

    // 192.0.2.1 is TEST-NET-1 (RFC 5737), reserved for documentation: even without the guard nobody answers.
    const outcome = await outcomeOf(() => net.connect(80, '192.0.2.1'));

    expect(outcome).toBe('ERR_TEST_NETWORK_BLOCKED');
    expect(consumeBlocked(guardState())).toEqual(['192.0.2.1:80']);
  });

  // Node reads a string port the way Number() does, so ' 80' is port 80: read as a pipe, it would get past the guard.
  it('Then a port passed as a padded string is still a port, and is refused', async () => {
    expect.assertions(2);

    const outcome = await outcomeOf(() => {
      const socket = new net.Socket();
      // A string port, as a config file gives one: the types want a number, Node takes either.
      Reflect.apply(socket.connect, socket, [' 80', '192.0.2.1']);
      return socket;
    });

    expect(outcome).toBe('ERR_TEST_NETWORK_BLOCKED');
    expect(consumeBlocked(guardState())).toEqual(['192.0.2.1: 80']);
  });

  // Node hands a host it cannot read as an address, other than localhost, to DNS, which may answer with any address.
  it('Then a name the hosts file does not answer is refused, since DNS could resolve it anywhere', async () => {
    const hosts = ['127.0.0.1.', 'localhost.', 'app.localhost', '[::1]'];
    expect.assertions(hosts.length + 1);

    for (const host of hosts) {
      expect(await outcomeOf(() => net.connect(80, host)), host).toBe('ERR_TEST_NETWORK_BLOCKED');
    }

    expect(consumeBlocked(guardState())).toEqual(hosts.map(host => `${host}:80`));
  });

  // fetch reaches Socket#connect some 25 frames below its caller: the report must still name the line that called it.
  it('Then a refused fetch is reported with the line that made it', async () => {
    expect.assertions(2);

    // port 80: fetch refuses its blocked ports, such as 9, before it opens any socket
    await expect(fetch('http://192.0.2.1:80/')).rejects.toThrow();

    const [entry] = (guardState()?.blocked ?? []) as { frames?: string[] }[];
    expect(entry?.frames?.join('\n')).toContain('network-guard.spec.ts');
    consumeBlocked(guardState());
  });

  // The canary for the per-test check: this test swallows a refused connection and would pass on its own, so it is
  // marked `fails`, and stays green only while the guard fails it. Its onTestFinished takes the connection out of the
  // file-level list only, which would otherwise fail this file for it.
  it.fails(
    'Then a test that swallows a refused connection is failed by the per-test check',
    async ({ onTestFinished }) => {
      expect.assertions(1);
      onTestFinished(() => {
        const state = guardState();
        if (state) state.inFile = state.inFile.filter(entry => entry.target !== '192.0.2.1:9');
      });

      expect(await outcomeOf(() => net.connect(9, '192.0.2.1'))).toBe('ERR_TEST_NETWORK_BLOCKED');
    },
  );

  it('Then a connection to the loopback interface goes through, by address or by name in any case', async () => {
    expect.assertions(2);
    const server = net.createServer(socket => socket.end());
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as net.AddressInfo;

    try {
      expect(await outcomeOf(() => net.connect(port, '127.0.0.1'))).toBe('connected');
      expect(await outcomeOf(() => net.connect({ port, host: 'LOCALHOST', family: 4 }))).toBe('connected');
    } finally {
      server.close();
    }
  });

  // vitest.config.ts clears them: with a proxy on loopback the guard would see only the socket to the proxy.
  it('Then no proxy setting reaches the tests', () => {
    const names = ['HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY', 'NODE_USE_ENV_PROXY'].flatMap(name => [
      name,
      name.toLowerCase(),
    ]);
    expect.assertions(names.length + 1);

    for (const name of names) expect(process.env[name], name).toBeUndefined();
    expect(process.env['NO_PROXY']).toBe('*');
  });
});
