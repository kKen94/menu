# 0027. Every page opens from the copy on the phone

- **Status:** accepted, 2026-12-28; supersedes how a page opens in [0018](0018-shopping-list-in-the-app.md); the limit
  of 3 seconds is superseded by [0028](0028-after-a-release-in-part.md)
- **Criteria:** A3, A5, A6, P3

## Context

A page that opened asked the server first, and used the copy on the phone when no answer came in 3 seconds
([0018](0018-shopping-list-in-the-app.md)). An expired login and a new release showed at once, but the opening depended
on whatever answered. Tried in Chrome, with the app whole on the phone:

- a proxy with no app behind it, as while a release replaces the container, showed its «Bad Gateway» instead of the app;
- the same proxy, when it answers 404, had Angular's service worker take the app off the phone: without a network it no
  longer opened;
- on a weak line, just after a release, the new page arrived and its scripts did not: a blank screen for as long as they
  took;
- everywhere else a page waited for the server to get what it already had: 2 seconds, with a server that took 2.

## Options

1. **From the phone, always,** which is what Angular's service worker does when nothing is said. The login and a new
   release are seen a moment later, from the first answer of the api.
2. **From the server first, with the net mended:** errors that count as no answer, and the files of a new release within
   the 3 seconds too. The opening still waits for the server, and the rules on what is a good answer grow with every
   kind of proxy.

## Decision

Option 1.

- **The login:** when it has expired, the first answer to the page is a 401. The page says so, and «Entra di nuovo» asks
  the server for that same page (`?ngsw-bypass`, which the service worker leaves alone): the login answers in its place.
- **A new release:** the first answer of the api says which one runs, and the app moves to it as one that is open does
  ([0023](0023-an-open-app-moves-to-the-new-release.md)). It starts again only once the new one is on the phone, or the
  page would open as it was. One that did not come is looked for again when the person comes back, or goes to another
  section.
- **What only the server gives** (`/api`, `/mcp`, `/.well-known`, a file opened by its address) is left to it, in
  `navigationUrls` of [ngsw-config.json](../../client/ngsw-config.json).
- **There is a net under Angular's service worker,** in the script that starts it
  ([service-worker.js](../../client/public/service-worker.js)). An answer to the list of the files that is not the app's
  is no answer. And after a release that came down in part, when Angular's leaves what opens to the network, a page and
  its files are the ones on the phone if the network is missing, without the app, or later than 3 seconds.

## Consequences

- With an expired login the app opens with what the phone has, and entering again takes one more tap. It was already so
  for whoever comes back to an open app, which is what a phone does most of the time.
- A release is on the screen a second or two after the opening, not with it. For whoever is already touching the page it
  is there at the next section.
- For that moment the page is of the release before the api's, at every opening after a release: what the api changes
  has to go on answering the page before it.
- To take a broken app off the phones there is `safety-worker.js` in place of `service-worker.js`
  ([client/README.md](../../client/README.md#troubleshooting)). Taking `ngsw.json` away does nothing any more.
- A browser that opens the app for the first time has no copy yet, and gets the page from the server.
- Checked by the spec of `public/service-worker.js`, which runs Angular's own service worker on the configuration of the
  build, and by the ones on the move to another release. A real iPhone is still to be tried.
