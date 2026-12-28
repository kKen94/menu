// The app's service worker: Angular's, with a net under it (ADR 0027 and 0028).
//
// Angular's opens every page from the copy on the phone, so the app is there at once whatever the signal is, and brings
// a new release down meanwhile. It asks the network through `self.fetch`, replaced here before it starts, because of two
// things it takes badly:
//
// - An error in place of ngsw.json, the list of the files of a release. While the app is away, or once the login has
//   expired, what stands in front of the server answers by itself, and a 404 is for Angular's worker the order to remove
//   the app from the phone. Here it is no answer at all, as without a network.
// - A release that comes down in part. Until one comes down whole, or the browser stops it, Angular's worker leaves to
//   the network the pages that open and the files they are made of: a blank screen, on the weak line that has just
//   failed. Here they go on opening from the phone, on the last release that is there whole.

// The addresses that are the server's, the same as in ngsw-config.json.
const SERVER_PAGE = /^\/(?:api|mcp|\.well-known)(?:\/|$)|\.[^/]*$/;

const ask = self.fetch;

self.fetch = async (request, options) => {
  const { pathname } = new URL(request.url);
  // A cache that fails has nothing, and the network is still there.
  const kept = await keptFor(request, pathname).catch(() => undefined);
  if (kept) return kept;
  const answer = await ask(request, options);
  if (pathname === '/ngsw.json' && !answer.ok) throw new TypeError('The app is away.');
  return answer;
};

// A file a page is made of (a script, a style, the font), or the page itself, which is one for every address of the app:
// Angular's worker notes down which release is the last one whole. What a page asks the api for, and what Angular's
// worker brings down, have no destination.
async function keptFor(request, path) {
  if (!request.destination) return undefined;
  if (request.mode !== 'navigate' || SERVER_PAGE.test(path)) return caches.match(request, { ignoreVary: true });
  const note = await caches.match('/latest', { cacheName: 'ngsw:/:db:control' });
  const { latest } = await note.json();
  return caches.match('/index.html', { cacheName: `ngsw:/:${latest}:assets:app:cache`, ignoreVary: true });
}

importScripts('./ngsw-worker.js');
