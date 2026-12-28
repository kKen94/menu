import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { type Config, type Filesystem, Generator } from '@angular/service-worker/config';
import { INSTALLED_RELEASE, ORIGIN, SERVER_PAGE } from '../mocks/installed-app.mock';
import { ANGULAR_WORKER_FILE, OUR_WORKER_FILE, WORKER_CONFIG_FILE } from './paths';

/** What the network does with a request for this path. */
export type Network = (path: string) => Promise<Response>;

/** The app as installed on a phone, with its service worker running: what a page or a request gets. */
export interface InstalledApp {
  /** Opens a page of the app from scratch. */
  open(path: string): Promise<string>;
  /** Loads a file a page is made of, such as its script. */
  load(path: string): Promise<string>;
  /** Asks the server for something, from a page of the app. */
  ask(path: string): Promise<string>;
  /** Looks for another release, as the app does when the api runs one; whether it has come down. */
  update(): Promise<boolean>;
  /** Whether the app is still on the phone. */
  isInstalled(): boolean;
  /** From now on the network does this. */
  setNetwork(network: Network): void;
  /** From now on the browser's caches do this, whatever they are asked for. */
  setCaches(answer: Network): void;
}

/** A request with its address worked out from the app's, as in a browser: Node has no page to start from. */
class PageRequest extends Request {
  constructor(input: string | Request, init?: RequestInit) {
    super(typeof input === 'string' ? new URL(input, ORIGIN) : input, init);
  }
}

/** One of the browser's caches, by address. */
class FakeCache {
  /** What it does in place of looking. */
  trouble?: Network;
  private readonly answers = new Map<string, Response>();

  match(request: Request): Promise<Response | undefined> {
    return this.trouble?.(request.url) ?? Promise.resolve(this.answers.get(request.url)?.clone());
  }

  put(request: Request, answer: Response): Promise<void> {
    this.answers.set(request.url, answer);
    return Promise.resolve();
  }

  keys(): Promise<Request[]> {
    return Promise.resolve([...this.answers.keys()].map(url => new Request(url)));
  }
}

/** A page of the app that is open, for its service worker. */
class FakeClient {
  /** What the worker has told it. */
  readonly told: { type: string; result?: boolean }[] = [];

  postMessage(message: { type: string; result?: boolean }): void {
    this.told.push(message);
  }
}

/** @returns ngsw-config.json, as it is written. */
function readConfig(): Config {
  return JSON.parse(readFileSync(WORKER_CONFIG_FILE, 'utf8')) as Config;
}

/** @returns an address for each pattern that ngsw-config.json leaves to the server. */
export function serverAddresses(): string[] {
  const patterns = readConfig().navigationUrls!.filter(pattern => pattern.startsWith('!'));
  return patterns.map(pattern => pattern.slice(1).replace('/**/*.*', '/any/file.txt').replace('**', 'any/page'));
}

/**
 * Has a server run a release: it gives the files, their list as the build writes it from ngsw-config.json, and a page of
 * its own at any other address.
 *
 * @param files - the files of the release, by path.
 * @returns the network with that server.
 */
export async function serverOf(files: Readonly<Record<string, string>>): Promise<Network> {
  const build: Filesystem = {
    list: () => Promise.resolve(Object.keys(files)),
    read: file => Promise.resolve(files[file]!),
    hash: file => Promise.resolve(createHash('sha1').update(files[file]!).digest('hex')),
    write: () => Promise.resolve(),
  };
  const list = JSON.stringify(await new Generator(build, '/').process(readConfig()));
  return path => {
    const isList = path === '/ngsw.json';
    const headers = { 'Content-Type': isList ? 'application/json' : 'text/html' };
    return Promise.resolve(new Response(isList ? list : (files[path] ?? SERVER_PAGE), { headers }));
  };
}

/** Installs the app, runs its service worker as the browser does, and opens it once with the network. */
export async function installApp(): Promise<InstalledApp> {
  let network = await serverOf(INSTALLED_RELEASE);
  let isInstalled = true;
  let asked = 0;
  const caches = new Map<string, FakeCache>();
  const handlers = new Map<string, (event: object) => void>();
  const page = new FakeClient();
  const scope = createContext({
    Client: FakeClient,
    Headers,
    Request: PageRequest,
    Response,
    URL,
    setTimeout: globalThis.setTimeout,
    clearTimeout: globalThis.clearTimeout,
    registration: {
      scope: `${ORIGIN}/`,
      unregister: (): Promise<void> => {
        isInstalled = false;
        return Promise.resolve();
      },
    },
    clients: { get: () => Promise.resolve(undefined), matchAll: () => Promise.resolve([page]) },
    caches: {
      open: (name: string): Promise<FakeCache> => {
        const cache = caches.get(name) ?? new FakeCache();
        caches.set(name, cache);
        return Promise.resolve(cache);
      },
      keys: () => Promise.resolve([...caches.keys()]),
      delete: (name: string) => Promise.resolve(caches.delete(name)),
      match: async (request: string | Request, among: { cacheName?: string } = {}): Promise<Response | undefined> => {
        const wanted = new PageRequest(typeof request === 'string' ? request : request.url);
        const looked = [...caches].filter(([name]) => name === (among.cacheName ?? name));
        const kept = await Promise.all(looked.map(([, cache]) => cache.match(wanted)));
        return kept.find(Boolean);
      },
    },
    addEventListener: (type: string, handler: (event: object) => void) => handlers.set(type, handler),
    fetch: (request: Request) => network(new URL(request.url).pathname),
    importScripts: () => runInContext(readFileSync(ANGULAR_WORKER_FILE, 'utf8'), scope) as unknown,
  });
  scope['self'] = scope;
  runInContext(readFileSync(OUR_WORKER_FILE, 'utf8'), scope);

  const request = async (path: string, mode: string, destination: string, accept: string): Promise<string> => {
    let answer: Promise<Response> | undefined;
    handlers.get('fetch')?.({
      clientId: mode === 'navigate' ? '' : 'the page',
      request: { url: `${ORIGIN}${path}`, method: 'GET', mode, destination, headers: new Headers({ accept }) },
      respondWith: (given: Promise<Response>): void => void (answer = given),
      waitUntil: (): undefined => undefined,
    });
    // What the worker leaves alone, the browser asks the network by itself.
    return (await (answer ?? network(new URL(path, ORIGIN).pathname))).text();
  };
  const app: InstalledApp = {
    open: path => request(path, 'navigate', 'document', 'text/html'),
    load: path => request(path, 'cors', 'script', '*/*'),
    ask: path => request(path, 'cors', '', 'application/json'),
    update: async (): Promise<boolean> => {
      asked += 1;
      page.told.length = 0;
      await new Promise<void>(done => {
        handlers.get('message')?.({
          data: { action: 'CHECK_FOR_UPDATES', nonce: asked },
          source: page,
          waitUntil: (work: Promise<void>): void => void work.then(done),
        });
      });
      return page.told.some(({ type, result }) => type === 'OPERATION_COMPLETED' && result === true);
    },
    isInstalled: () => isInstalled,
    setNetwork: next => {
      network = next;
    },
    setCaches: answer => {
      for (const cache of caches.values()) cache.trouble = answer;
    },
  };
  await app.open('/');
  return app;
}
