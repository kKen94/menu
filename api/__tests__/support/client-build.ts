import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** A small build of the client, written for a spec, and what lies next to it. */
export interface ClientBuild {
  /** The build's folder, to hand to `loadClientFiles`. */
  dir: string;
  /** What `index.html` holds. */
  index: string;
  /** What the file next to the build holds: no request may ever get it. */
  outside: string;
  /** Removes the build and the file next to it. */
  remove: () => Promise<void>;
}

/**
 * Writes a build shaped like the client's (hashed scripts and styles, the service worker's files, the manifest, icons
 * and fonts in folders, a site's metadata under `/.well-known`), plus a file of an unknown type, a file next to the build
 * and, inside the build, a link to that file. The link and the file outside must never be served.
 *
 * @returns the build, in a new folder of the system's temporary directory.
 */
export async function writeClientBuild(): Promise<ClientBuild> {
  const root = await mkdtemp(join(tmpdir(), 'menu-client-build-'));
  const dir = join(root, 'browser');
  const index = '<!doctype html><title>menu</title><app-root></app-root>';
  const outside = 'NEXT-TO-THE-BUILD-NEVER-SERVED';
  const files: Record<string, string> = {
    'index.html': index,
    'main-ABCD2345.js': 'console.log("main");',
    'chunk-Bs2aOOYB.js': 'console.log("chunk");',
    'chunk-BwYTH-US.js': 'console.log("another chunk");',
    'legacy-settings.js': 'console.log("copied from public/, never renamed");',
    'styles-EFGH2345.css': 'body{margin:0}',
    'theme.js': 'document.documentElement.dataset.theme="auto";',
    'ngsw-worker.js': 'self.addEventListener("fetch",()=>{});',
    'ngsw.json': '{"configVersion":1}',
    'manifest.webmanifest': '{"name":"menu"}',
    'favicon.svg': '<svg xmlns="http://www.w3.org/2000/svg"/>',
    'icons/icon-192.png': 'png bytes',
    'media/figtree-latin-IJKL2345.woff2': 'woff2 bytes',
    'media/figtree-latin-ext-Mn_p-7Qr.woff2': 'woff2 bytes',
    'notes.xyz': 'a file of a type the build does not write',
    '.well-known/assetlinks.json': '[]',
  };
  await mkdir(join(dir, 'icons'), { recursive: true });
  await mkdir(join(dir, 'media'));
  await mkdir(join(dir, '.well-known'));
  for (const [name, content] of Object.entries(files)) await writeFile(join(dir, name), content);
  await writeFile(join(root, 'outside.html'), outside);
  await symlink(join(root, 'outside.html'), join(dir, 'linked.html'));
  return { dir, index, outside, remove: () => rm(root, { recursive: true, force: true }) };
}
