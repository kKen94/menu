import { type AddressInfo, type Socket, connect, createServer } from 'node:net';

/** A TCP proxy on this machine in front of the test Postgres, which can stop passing bytes and keep the connections. */
export interface FreezableProxy {
  /** The database's address, through the proxy. */
  url: string;
  /** From now on nothing passes, either way: Postgres looks connected and never answers, as when its container is paused. */
  freeze: () => void;
  /** Closes every connection, then the proxy. */
  close: () => Promise<void>;
}

/**
 * Starts a proxy on the loopback interface in front of a database.
 *
 * @param databaseUrl - the database to stand in front of.
 * @returns the proxy, with the address that goes through it.
 */
export async function startFreezableProxy(databaseUrl: string): Promise<FreezableProxy> {
  const target = new URL(databaseUrl);
  const sockets = new Set<Socket>();
  let frozen = false;
  const server = createServer(client => {
    const upstream = connect(Number(target.port), target.hostname);
    for (const [from, to] of [
      [client, upstream],
      [upstream, client],
    ] as const) {
      sockets.add(from);
      from.on('data', (chunk: Buffer) => {
        if (!frozen) to.write(chunk);
      });
      from.on('error', () => undefined);
      from.on('close', () => {
        to.destroy();
      });
    }
  });
  await new Promise<void>(resolve => {
    server.listen(0, '127.0.0.1', resolve);
  });
  const proxied = new URL(databaseUrl);
  proxied.hostname = '127.0.0.1';
  proxied.port = String((server.address() as AddressInfo).port);
  return {
    url: proxied.href,
    freeze: (): void => {
      frozen = true;
    },
    close: (): Promise<void> =>
      new Promise<void>(resolve => {
        for (const socket of sockets) socket.destroy();
        server.close(() => {
          resolve();
        });
      }),
  };
}
