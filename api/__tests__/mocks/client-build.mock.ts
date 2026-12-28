/**
 * The files of a build shaped like the client's: hashed scripts and styles, the service worker's files, the manifest,
 * icons and fonts in folders, a site's metadata under `/.well-known`, and one of an unknown type.
 */
export const BUILD_FILES = {
  'index.html': '<!doctype html><title>menu</title><app-root></app-root>',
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

/** What the file next to the build holds: no request may ever get it. */
export const OUTSIDE = 'NEXT-TO-THE-BUILD-NEVER-SERVED';
