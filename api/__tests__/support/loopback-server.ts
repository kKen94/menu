import { once } from 'node:events';
import type { Server } from 'node:http';
import type Koa from 'koa';

/**
 * Starts an app on a free port of 127.0.0.1 only. Given a bare app, supertest listens on every interface of the machine
 * (and macOS asks about its firewall); a server started here is reachable from this machine alone.
 *
 * @param app - the Koa app under test.
 * @returns the listening server: hand it to supertest, and close it with {@link closeServer}.
 */
export async function listenOnLoopback(app: Koa): Promise<Server> {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return server;
}

/**
 * Stops a server started by {@link listenOnLoopback}.
 *
 * @param server - the server to close.
 */
export async function closeServer(server: Server): Promise<void> {
  await new Promise<void>((resolve, reject) => server.close(error => (error ? reject(error) : resolve())));
}
