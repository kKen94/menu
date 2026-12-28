import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fromServer } from '@helpers';
import { INSTALLED_RELEASE, NEXT_RELEASE, SERVER_PAGE, THIRD_RELEASE } from '../mocks/installed-app.mock';
import { type InstalledApp, type Network, installApp, serverAddresses, serverOf } from '../support/installed-app';
import { CLIENT_DIR, WORKER_CONFIG_FILE } from '../support/paths';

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

/**
 * Has a release come down in part: everything of it but its script.
 *
 * @param app - the app on the phone.
 * @param files - the files of the release, by path.
 * @returns whether it has come down, for the app.
 */
async function comeInPart(app: InstalledApp, files: Readonly<Record<string, string>>): Promise<boolean> {
  const server = await serverOf(files);
  app.setNetwork(path => (path.endsWith('.js') ? lost(path) : server(path)));
  return app.update();
}

describe('Given the app installed on a phone, with its service worker', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('Then it is the one the app registers, and pages open from the phone', () => {
    expect.assertions(2);
    const config = readFileSync(join(CLIENT_DIR, 'src/app/app.config.ts'), 'utf8');

    expect(config).toContain("provideServiceWorker('service-worker.js'");
    // Angular's own way, when nothing is said: the other one asks the network first.
    expect(readFileSync(WORKER_CONFIG_FILE, 'utf8')).not.toContain('freshness');
  });

  describe.each([
    ['is whole', installApp],
    [
      'is whole, and the next one has come down in part',
      async (): Promise<InstalledApp> => {
        const app = await installApp();
        await comeInPart(app, NEXT_RELEASE);
        return app;
      },
    ],
  ])('When its release %s', (_what, install) => {
    it.each([
      ['a server that has another page', always(SERVER_PAGE)],
      ['no network', lost],
      ['a network that never answers', never],
      [
        'a line where pages come and scripts do not',
        (path): ReturnType<Network> => (path.endsWith('.js') ? never : always(SERVER_PAGE))(path),
      ],
      ['a proxy with no app behind', always('404 page not found', 404)],
      ['a server in trouble', always('Bad Gateway', 502)],
      ['the login, which refuses', always('{}', 401, 'application/json')],
    ] satisfies [string, Network][])(
      'Then with %s a page and its files are the ones on the phone, at once',
      async (_trouble, network) => {
        expect.assertions(2);
        const app = await install();
        app.setNetwork(network);

        await expect(app.open('/spesa')).resolves.toBe(INSTALLED_RELEASE['/index.html']);
        await expect(app.load('/main-1.js')).resolves.toBe(INSTALLED_RELEASE['/main-1.js']);
      },
    );

    it.each([...serverAddresses(), fromServer('/spesa')])('Then %s is the server’s to give', async address => {
      expect.assertions(1);
      const app = await install();
      app.setNetwork(always(SERVER_PAGE));

      await expect(app.open(address)).resolves.toBe(SERVER_PAGE);
    });

    it('Then a file that is not on the phone is the server’s to give', async () => {
      expect.assertions(2);
      const app = await install();
      app.setNetwork(always('another script'));

      await expect(app.load('/other.js')).resolves.toBe('another script');

      app.setNetwork(lost);

      await expect(app.load('/other.js')).resolves.toBe('');
    });

    it('Then what a page asks the server for has no limit here, since each page sets its own', async () => {
      expect.assertions(1);
      const app = await install();
      app.setNetwork(path => new Promise(resolve => setTimeout(resolve, 60_000, new Response(`late ${path}`))));

      const asked = app.ask('/api/shopping');
      await vi.advanceTimersByTimeAsync(60_000);

      await expect(asked).resolves.toBe('late /api/shopping');
    });

    it('Then what the server refuses reaches the page that asked for it', async () => {
      expect.assertions(1);
      const app = await install();
      app.setNetwork(always('the login has expired', 401, 'application/json'));

      await expect(app.ask('/api/shopping')).resolves.toBe('the login has expired');
    });

    it('Then another release opens once it has come down', async () => {
      expect.assertions(3);
      const app = await install();
      app.setNetwork(await serverOf(NEXT_RELEASE));

      await expect(app.update()).resolves.toBe(true);

      app.setNetwork(lost);

      await expect(app.open('/spesa')).resolves.toBe(NEXT_RELEASE['/index.html']);
      await expect(app.load('/main-2.js')).resolves.toBe(NEXT_RELEASE['/main-2.js']);
    });

    it.each([
      ['a proxy with no app behind', always('404 page not found', 404, 'text/plain')],
      ['an api that does not find the list', always('{}', 404, 'application/json')],
      ['a server in trouble', always('Bad Gateway', 502)],
      ['the login, which refuses', always('{}', 401, 'application/json')],
      ['the login, which answers with its page', always('<h1>Login</h1>')],
    ])('Then %s, asked for another release, leaves the app on the phone', async (_trouble, network) => {
      expect.assertions(4);
      const app = await install();
      app.setNetwork(network);

      await expect(app.update()).resolves.toBe(false);
      expect(app.isInstalled()).toBe(true);

      app.setNetwork(lost);

      await expect(app.open('/spesa')).resolves.toBe(INSTALLED_RELEASE['/index.html']);
      await expect(app.load('/main-1.js')).resolves.toBe(INSTALLED_RELEASE['/main-1.js']);
    });

    it('Then with caches that fail the app is the server’s', async () => {
      expect.assertions(2);
      const app = await install();
      app.setCaches(lost);
      app.setNetwork(await serverOf(NEXT_RELEASE));

      await expect(app.open('/spesa')).resolves.toBe(SERVER_PAGE);
      await expect(app.load('/main-2.js')).resolves.toBe(NEXT_RELEASE['/main-2.js']);
    });

    it('Then with caches that never answer, what a page asks the server for still comes', async () => {
      expect.assertions(1);
      const app = await install();
      app.setCaches(never);
      app.setNetwork(always('the list'));

      await expect(app.ask('/api/shopping')).resolves.toBe('the list');
    });
  });

  it('Then with several releases on the phone the one that opens is the last one whole', async () => {
    expect.assertions(4);
    const app = await installApp();
    app.setNetwork(await serverOf(NEXT_RELEASE));

    await expect(app.update()).resolves.toBe(true);
    await expect(comeInPart(app, THIRD_RELEASE)).resolves.toBe(false);

    await expect(app.open('/spesa')).resolves.toBe(NEXT_RELEASE['/index.html']);
    await expect(app.load('/main-2.js')).resolves.toBe(NEXT_RELEASE['/main-2.js']);
  });
});
