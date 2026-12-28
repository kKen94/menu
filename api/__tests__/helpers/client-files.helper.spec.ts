import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { CONSTANTS } from '@constants';
import { clientFileFor, loadClientFiles, logger } from '@helpers';
import type { ClientFiles } from '@models';
import { BUILD_FILES } from '../mocks/client-build.mock.ts';
import { type ClientBuild, writeClientBuild } from '../support/client-build.ts';

describe('Given the client’s build in a folder', () => {
  let build: ClientBuild;
  let files: ClientFiles;

  beforeAll(async () => {
    build = await writeClientBuild();
    files = await loadClientFiles(build.dir);
  });

  afterAll(async () => {
    await build.remove();
  });

  describe('When the api reads it', () => {
    it('Then every file of the build is there, by the path a browser asks for, and the link to a file outside is not', () => {
      expect.assertions(1);

      expect([...files.keys()].sort()).toEqual([
        '/.well-known/assetlinks.json',
        '/chunk-Bs2aOOYB.js',
        '/chunk-BwYTH-US.js',
        '/favicon.svg',
        '/icons/icon-192.png',
        '/index.html',
        '/legacy-settings.js',
        '/main-ABCD2345.js',
        '/manifest.webmanifest',
        '/media/figtree-latin-IJKL2345.woff2',
        '/media/figtree-latin-ext-Mn_p-7Qr.woff2',
        '/ngsw-worker.js',
        '/ngsw.json',
        '/notes.xyz',
        '/styles-EFGH2345.css',
        '/theme.js',
      ]);
    });

    it.each([
      ['/main-ABCD2345.js', CONSTANTS.CLIENT_FILES.CACHE_IMMUTABLE],
      ['/chunk-Bs2aOOYB.js', CONSTANTS.CLIENT_FILES.CACHE_IMMUTABLE],
      ['/chunk-BwYTH-US.js', CONSTANTS.CLIENT_FILES.CACHE_IMMUTABLE],
      ['/media/figtree-latin-ext-Mn_p-7Qr.woff2', CONSTANTS.CLIENT_FILES.CACHE_IMMUTABLE],
      ['/legacy-settings.js', CONSTANTS.CLIENT_FILES.CACHE_REVALIDATE],
      ['/styles-EFGH2345.css', CONSTANTS.CLIENT_FILES.CACHE_IMMUTABLE],
      ['/media/figtree-latin-IJKL2345.woff2', CONSTANTS.CLIENT_FILES.CACHE_IMMUTABLE],
      ['/index.html', CONSTANTS.CLIENT_FILES.CACHE_REVALIDATE],
      ['/ngsw-worker.js', CONSTANTS.CLIENT_FILES.CACHE_REVALIDATE],
      ['/ngsw.json', CONSTANTS.CLIENT_FILES.CACHE_REVALIDATE],
      ['/theme.js', CONSTANTS.CLIENT_FILES.CACHE_REVALIDATE],
      ['/manifest.webmanifest', CONSTANTS.CLIENT_FILES.CACHE_REVALIDATE],
      ['/icons/icon-192.png', CONSTANTS.CLIENT_FILES.CACHE_REVALIDATE],
    ])('Then %s is cached with %j: kept when its name carries a hash, asked for again otherwise', (path, cache) => {
      expect.assertions(1);

      expect(files.get(path)?.cacheControl).toBe(cache);
    });

    it.each([
      ['/index.html', 'text/html; charset=utf-8'],
      ['/main-ABCD2345.js', 'text/javascript; charset=utf-8'],
      ['/styles-EFGH2345.css', 'text/css; charset=utf-8'],
      ['/ngsw.json', 'application/json; charset=utf-8'],
      ['/manifest.webmanifest', 'application/manifest+json; charset=utf-8'],
      ['/favicon.svg', 'image/svg+xml'],
      ['/icons/icon-192.png', 'image/png'],
      ['/media/figtree-latin-IJKL2345.woff2', 'font/woff2'],
      ['/notes.xyz', 'application/octet-stream'],
    ])('Then %s is sent as %s', (path, type) => {
      expect.assertions(1);

      expect(files.get(path)?.type).toBe(type);
    });

    it('Then each file has a strong ETag from its bytes: equal bytes, equal tag', async () => {
      expect.assertions(3);
      const copy = await mkdtemp(join(tmpdir(), 'menu-client-copy-'));
      await writeFile(join(copy, 'index.html'), BUILD_FILES['index.html']);
      const again = await loadClientFiles(copy);
      await rm(copy, { recursive: true, force: true });

      expect(files.get('/index.html')?.etag).toMatch(/^"[A-Za-z0-9_-]{43}"$/);
      expect(again.get('/index.html')?.etag).toBe(files.get('/index.html')?.etag);
      expect(files.get('/theme.js')?.etag).not.toBe(files.get('/index.html')?.etag);
    });

    it('Then a file of a type the build does not write is warned about, by its path', async () => {
      expect.assertions(1);
      const warn = vi.spyOn(logger, 'warn');

      await loadClientFiles(build.dir);

      expect(warn.mock.calls).toEqual([
        [`The client's build has a file of an unknown type, sent as bytes: ${join(build.dir, 'notes.xyz')}`],
      ]);
    });
  });

  describe('When the folder has no index.html', () => {
    it('Then the api does not start, and the error names the variable', async () => {
      expect.assertions(1);
      const empty = await mkdtemp(join(tmpdir(), 'menu-client-empty-'));
      const load = loadClientFiles(empty);

      await expect(load).rejects.toThrow(`MENU_CLIENT_DIR is ${empty}, which has no index.html`);
      await rm(empty, { recursive: true, force: true });
    });
  });

  describe('When the folder does not exist', () => {
    it('Then the api does not start, and the error names the variable and keeps the cause', async () => {
      expect.assertions(2);
      const missing = join(build.dir, 'no-such-folder');

      const error = await loadClientFiles(missing).catch((caught: unknown) => caught);

      expect(error).toEqual(new Error(`MENU_CLIENT_DIR is ${missing}, which cannot be read`));
      expect((error as Error).cause).toMatchObject({ code: 'ENOENT' });
    });
  });

  describe('When a request asks for a path', () => {
    it.each(['/main-ABCD2345.js', '/icons/icon-192.png', '/ngsw.json', '/index.html', '/.well-known/assetlinks.json'])(
      'Then %s gets its own file',
      path => {
        expect.assertions(1);

        expect(clientFileFor(files, path)).toBe(files.get(path));
      },
    );

    it.each(['/', '/recipes', '/recipes/42', '/week/2026-12-14', '/apiary', '/mcpx', '/.well-knownx', '/well-known/x'])(
      'Then the navigation to %s gets index.html, for the Angular router',
      path => {
        expect.assertions(1);

        expect(clientFileFor(files, path)).toBe(files.get('/index.html'));
      },
    );

    it.each([
      '/missing.js',
      '/icons/missing.png',
      '/INDEX.HTML',
      '/linked.html',
      '/outside.html',
      '/main-ABCD2345.js/',
    ])('Then %s gets nothing: a missing file ends in a 404, never in the page', path => {
      expect.assertions(1);

      expect(clientFileFor(files, path)).toBeUndefined();
    });

    it.each(['/api', '/api/', '/api/health', '/api/nope', '/API/health', '/Api', '/mcp', '/mcp/', '/mcp/x', '/MCP'])(
      'Then %s gets nothing: the api and the MCP server answer for themselves',
      path => {
        expect.assertions(1);

        expect(clientFileFor(files, path)).toBeUndefined();
      },
    );

    it.each([
      '/.well-known',
      '/.well-known/',
      '/.well-known/oauth-protected-resource',
      '/.well-known/oauth-protected-resource/mcp',
      '/.well-known/oauth-authorization-server',
      '/.WELL-KNOWN/oauth-protected-resource',
    ])('Then %s gets nothing: a missing piece of metadata ends in a 404, never in the page', path => {
      expect.assertions(1);

      expect(clientFileFor(files, path)).toBeUndefined();
    });
  });
});
