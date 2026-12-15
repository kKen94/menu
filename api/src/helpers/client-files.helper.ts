import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { extname, join, posix, relative, sep } from 'node:path';
import { CONSTANTS } from '@constants';
import type { ClientFile, ClientFiles } from '@models';
import { logger } from './logger.helper.ts';

/**
 * Reads the client's build into memory, once, at start: a few hundred KB. A request is answered from this map and never
 * from the disk, so no path a browser sends can reach a file outside the build, and the container's filesystem can be
 * read-only. Links are skipped: only the build's own files are served.
 *
 * @param dir - the folder of the build (`client/dist/browser`), from `MENU_CLIENT_DIR`.
 * @returns the files, by the path a browser asks for.
 * @throws Error when the folder cannot be read, or has no index.html: the api must not start without its pages.
 */
export async function loadClientFiles(dir: string): Promise<ClientFiles> {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true }).catch((error: unknown) => {
    throw new Error(`MENU_CLIENT_DIR is ${dir}, which cannot be read`, { cause: error });
  });
  const files = new Map<string, ClientFile>();
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const path = join(entry.parentPath, entry.name);
    const body = await readFile(path);
    const type = CONSTANTS.CLIENT_FILES.CONTENT_TYPES[extname(entry.name)];
    if (type === undefined) logger.warn(`The client's build has a file of an unknown type, sent as bytes: ${path}`);
    const served = `/${relative(dir, path).split(sep).join('/')}`;
    files.set(served, {
      body,
      type: type ?? CONSTANTS.CLIENT_FILES.UNKNOWN_TYPE,
      etag: `"${createHash('sha256').update(body).digest('base64url')}"`,
      cacheControl: CONSTANTS.CLIENT_FILES.HASHED_PATH.test(served)
        ? CONSTANTS.CLIENT_FILES.CACHE_IMMUTABLE
        : CONSTANTS.CLIENT_FILES.CACHE_REVALIDATE,
    });
  }
  if (!files.has(CONSTANTS.CLIENT_FILES.INDEX)) {
    throw new Error(`MENU_CLIENT_DIR is ${dir}, which has no index.html: it must be the client's build folder`);
  }
  return files;
}

/**
 * Chooses what a GET or a HEAD gets from the client's build: the file at that path, or index.html for a navigation to a
 * client route, which is a path whose last segment has no extension (`/`, `/recipes/42`). A missing asset
 * (`/missing.js`) gets nothing, so it ends in a 404 instead of a page the browser would run as a script. Under the API
 * prefix and the MCP path nothing is chosen either: those answer only for themselves. Under `/.well-known` a file of the
 * build is served, but nothing else gets the page: it is where clients look for a site's metadata, such as the OAuth
 * login Claude looks for after a 401 from the MCP server, and the page there would read as an answer.
 *
 * @param files - the client's build.
 * @param path - the request's path, as it arrived.
 * @returns the file to send, or `undefined` to let the request go on.
 */
export function clientFileFor(files: ClientFiles, path: string): ClientFile | undefined {
  if (isUnder(path, CONSTANTS.API_PREFIX) || isUnder(path, CONSTANTS.MCP.PATH)) return undefined;
  const file = files.get(path);
  if (file !== undefined) return file;
  if (isUnder(path, CONSTANTS.WELL_KNOWN_PREFIX)) return undefined;
  return posix.extname(path) === '' ? files.get(CONSTANTS.CLIENT_FILES.INDEX) : undefined;
}

/**
 * Whether a path is a prefix or below it, segment by segment (`/api` and `/api/x`, not `/apiary`), ignoring case the
 * way the router does, so `/API/x` is not mistaken for a client route.
 *
 * @param path - the request's path.
 * @param prefix - the prefix, in lower case.
 * @returns true when the path is the prefix or below it.
 */
function isUnder(path: string, prefix: string): boolean {
  const lower = path.toLowerCase();
  return lower === prefix || lower.startsWith(`${prefix}/`);
}
