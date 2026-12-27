import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { createContext, runInContext } from 'node:vm';

/** public/service-worker.js, which the app registers, and the worker of Angular it starts. */
const OUR_WORKER = readFileSync(resolve(import.meta.dirname, '../../../public/service-worker.js'), 'utf8');
const ANGULAR_WORKER = readFileSync(
  createRequire(import.meta.url).resolve('@angular/service-worker/ngsw-worker.js'),
  'utf8',
);

/** Angular's worker prepares the app at once on localhost, and in its idle time anywhere else. */
const ORIGIN = 'http://localhost';
/** The page of the release installed on the phone. */
const INSTALLED_PAGE = 'the page kept on the phone';
/** What the build writes in ngsw.json, for an app of one page. */
const MANIFEST = {
  configVersion: 1,
  index: '/index.html',
  navigationRequestStrategy: 'freshness',
  navigationUrls: [{ positive: true, regex: '^\\/.*$' }],
  assetGroups: [{ name: 'app', installMode: 'prefetch', updateMode: 'prefetch', urls: ['/index.html'], patterns: [] }],
  hashTable: { '/index.html': createHash('sha1').update(INSTALLED_PAGE).digest('hex') },
};

/** A request with its address worked out from the app's, as in a browser: Node has no page to start from. */
class PageRequest extends Request {
  constructor(input: string | Request, init?: RequestInit) {
    super(typeof input === 'string' ? new URL(input, ORIGIN) : input, init);
  }
}

/** One of the browser's caches, by address. */
class FakeCache {
  private readonly answers = new Map<string, Response>();

  match(request: Request): Promise<Response | undefined> {
    return Promise.resolve(this.answers.get(request.url)?.clone());
  }

  put(request: Request, answer: Response): Promise<void> {
    this.answers.set(request.url, answer);
    return Promise.resolve();
  }
}

/** What the network does with a request for this path. */
type Network = (path: string) => Promise<Response>;

/** The app as installed on a phone, with its service worker running: what a page or a request gets. */
export interface InstalledApp {
  /** Opens a page of the app from scratch. */
  open(path: string): Promise<string>;
  /** Asks the server for something, from a page of the app. */
  ask(path: string): Promise<string>;
  /** From now on the network does this. */
  setNetwork(network: Network): void;
}

/** Installs the app, runs its service worker as the browser does, and opens it once with the network. */
export async function installApp(): Promise<InstalledApp> {
  const files: Record<string, string> = { '/ngsw.json': JSON.stringify(MANIFEST), '/index.html': INSTALLED_PAGE };
  let network: Network = path => Promise.resolve(new Response(files[path] ?? 'the page of the server'));
  const caches = new Map<string, FakeCache>();
  const handlers = new Map<string, (event: object) => void>();
  const scope = createContext({
    Request: PageRequest,
    Response,
    URL,
    setTimeout: globalThis.setTimeout,
    clearTimeout: globalThis.clearTimeout,
    registration: { scope: `${ORIGIN}/` },
    clients: { get: () => Promise.resolve(undefined) },
    caches: {
      open: (name: string): Promise<FakeCache> => {
        const cache = caches.get(name) ?? new FakeCache();
        caches.set(name, cache);
        return Promise.resolve(cache);
      },
      keys: () => Promise.resolve([...caches.keys()]),
      delete: (name: string) => Promise.resolve(caches.delete(name)),
    },
    addEventListener: (type: string, handler: (event: object) => void) => handlers.set(type, handler),
    fetch: (request: Request) => network(new URL(request.url).pathname),
    importScripts: () => runInContext(ANGULAR_WORKER, scope) as unknown,
  });
  scope['self'] = scope;
  runInContext(OUR_WORKER, scope);

  const request = async (path: string, mode: string, accept: string): Promise<string> => {
    const answer = new Promise<Response>(respondWith => {
      const event = {
        clientId: 'the page',
        request: { url: `${ORIGIN}${path}`, method: 'GET', mode, headers: new Headers({ accept }) },
        respondWith,
        waitUntil: (): undefined => undefined,
      };
      handlers.get('fetch')?.(event);
    });
    return (await answer).text();
  };
  const app: InstalledApp = {
    open: path => request(path, 'navigate', 'text/html'),
    ask: path => request(path, 'cors', 'application/json'),
    setNetwork: next => {
      network = next;
    },
  };
  await app.open('/');
  return app;
}
