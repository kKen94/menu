import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fromServer } from '@helpers';
import { INSTALLED_RELEASE, NETWORK_LIMIT_MS, NEXT_RELEASE, SERVER_PAGE } from '../mocks/installed-app.mock';
import { type InstalledApp, type Network, installApp, serverOf } from '../support/installed-app';
import { CLIENT_DIR } from '../support/paths';

/**
 * @param body - what a server says.
 * @param status - its status.
 * @param type - what kind of text it is.
 * @returns a network where every request gets that answer.
 */
function always(body: string, status = 200, type = 'text/html'): Network {
  return () => Promise.resolve(new Response(body, { status, headers: { 'Content-Type': type } }));
}

const lost: Network = () => Promise.reject(new TypeError('Failed to fetch'));
const never: Network = () => new Promise(() => undefined);

describe('Given the app installed on a phone, with its service worker', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('Then it is the one the app registers', () => {
    expect.assertions(1);

    expect(readFileSync(join(CLIENT_DIR, 'src/app/app.config.ts'), 'utf8')).toContain(
      "provideServiceWorker('service-worker.js'",
    );
  });

  it.each([
    ['a server that has another page', always(SERVER_PAGE)],
    ['no network', lost],
    ['a network that never answers', never],
    ['a proxy with no app behind it', always('404 page not found', 404)],
    ['a server in trouble', always('Bad Gateway', 502)],
  ])('Then with %s a page and its files are the ones on the phone, at once', async (_what, network) => {
    expect.assertions(2);
    const app = await installApp();
    app.setNetwork(network);

    await expect(app.open('/spesa')).resolves.toBe(INSTALLED_RELEASE['/index.html']);
    await expect(app.load('/main-1.js')).resolves.toBe(INSTALLED_RELEASE['/main-1.js']);
  });

  it.each([
    '/api',
    '/api/health',
    '/mcp',
    '/.well-known/oauth-protected-resource',
    '/icons/icon.png',
    fromServer('/spesa'),
  ])('Then %s is the server’s to give', async path => {
    expect.assertions(1);
    const app = await installApp();

    await expect(app.open(path)).resolves.toBe(SERVER_PAGE);
  });

  it('Then what a page asks the server for has no limit here, since each page sets its own', async () => {
    expect.assertions(1);
    const app = await installApp();
    app.setNetwork(
      path => new Promise(resolve => setTimeout(resolve, NETWORK_LIMIT_MS * 10, new Response(`late ${path}`))),
    );

    const asked = app.ask('/api/shopping');
    await vi.advanceTimersByTimeAsync(NETWORK_LIMIT_MS * 10);

    await expect(asked).resolves.toBe('late /api/shopping');
  });

  it('Then another release opens once it has come down', async () => {
    expect.assertions(3);
    const app = await installApp();
    app.setNetwork(await serverOf(NEXT_RELEASE));

    await expect(app.update()).resolves.toBe(true);

    app.setNetwork(lost);

    await expect(app.open('/spesa')).resolves.toBe(NEXT_RELEASE['/index.html']);
    await expect(app.load('/main-2.js')).resolves.toBe(NEXT_RELEASE['/main-2.js']);
  });

  it.each([
    ['a proxy with no app behind it', always('404 page not found', 404, 'text/plain')],
    ['a server in trouble', always('Bad Gateway', 502)],
    ['the login, which refuses', always('{}', 401, 'application/json')],
    ['the login, which answers with its page', always('<h1>Login</h1>')],
  ])('Then %s, asked for another release, leaves the app on the phone', async (_what, network) => {
    expect.assertions(4);
    const app = await installApp();
    app.setNetwork(network);

    await expect(app.update()).resolves.toBe(false);
    expect(app.isInstalled()).toBe(true);

    app.setNetwork(never);

    await expect(app.open('/spesa')).resolves.toBe(INSTALLED_RELEASE['/index.html']);
    await expect(app.load('/main-1.js')).resolves.toBe(INSTALLED_RELEASE['/main-1.js']);
  });

  describe('When a release comes down in part, and Angular’s worker leaves what opens to the network', () => {
    /** @returns the app on the phone, after that. */
    const installHalf = async (): Promise<InstalledApp> => {
      const app = await installApp();
      const server = await serverOf(NEXT_RELEASE);
      app.setNetwork(path => (path === '/main-2.js' ? lost(path) : server(path)));
      await app.update();
      return app;
    };

    it.each([
      ['no network', lost],
      ['a proxy with no app behind it', always('404 page not found', 404)],
      ['a server in trouble', always('Bad Gateway', 502)],
      ['the login, which refuses', always('{}', 401, 'application/json')],
    ])('Then with %s a page and its files are still the ones on the phone', async (_what, network) => {
      expect.assertions(2);
      const app = await installHalf();
      app.setNetwork(network);

      await expect(app.open('/spesa')).resolves.toBe(INSTALLED_RELEASE['/index.html']);
      await expect(app.load('/main-1.js')).resolves.toBe(INSTALLED_RELEASE['/main-1.js']);
    });

    it.each([
      ['a page', '/index.html', (app: InstalledApp): Promise<string> => app.open('/spesa')],
      ['a file of it', '/main-1.js', (app: InstalledApp): Promise<string> => app.load('/main-1.js')],
    ] as const)(
      'Then with a network that never answers %s is there once the limit has passed',
      async (_what, file, open) => {
        expect.assertions(2);
        const app = await installHalf();
        app.setNetwork(never);
        const opened = vi.fn();
        void open(app).then(opened);

        await vi.advanceTimersByTimeAsync(NETWORK_LIMIT_MS - 1);

        expect(opened).not.toHaveBeenCalled();

        await vi.advanceTimersByTimeAsync(1);

        expect(opened).toHaveBeenCalledExactlyOnceWith(INSTALLED_RELEASE[file]);
      },
    );

    it('Then a file that is not on the phone stays missing', async () => {
      expect.assertions(1);
      const app = await installHalf();
      app.setNetwork(lost);

      await expect(app.load('/main-2.js')).resolves.toBe('');
    });

    it('Then with a server that answers a page and its files are the server’s', async () => {
      expect.assertions(2);
      const app = await installHalf();
      app.setNetwork(await serverOf(NEXT_RELEASE));

      await expect(app.open('/spesa')).resolves.toBe(SERVER_PAGE);
      await expect(app.load('/main-2.js')).resolves.toBe(NEXT_RELEASE['/main-2.js']);
    });

    it('Then once it has come down whole it opens from the phone', async () => {
      expect.assertions(2);
      const app = await installHalf();
      app.setNetwork(await serverOf(NEXT_RELEASE));

      await expect(app.update()).resolves.toBe(true);

      app.setNetwork(never);

      await expect(app.open('/spesa')).resolves.toBe(NEXT_RELEASE['/index.html']);
    });
  });
});
