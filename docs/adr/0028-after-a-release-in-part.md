# 0028. After a release in part, too, every page opens from the phone

- **Status:** accepted, 2026-12-28; supersedes the limit of 3 seconds in [0027](0027-every-page-opens-from-the-phone.md)
- **Criteria:** A3, A5, A6

## Context

When a release comes down in part, Angular's service worker leaves the pages that open after it, and the files they are
made of, to the network: until one comes down whole, or the browser stops the worker. The net of
[0027](0027-every-page-opens-from-the-phone.md) asked the network first, and gave what is on the phone when the network
was missing, without the app, or later than 3 seconds. It decided on each request by itself, so a page could be of one
release and its files of another. Tried in Chrome, after a release whose main script had not arrived:

- on the same weak line the new page came and its script did not: a blank screen, still there after 20 seconds;
- with a network that never answers the app was there after 6 seconds, 3 for the page and 3 for its files;
- with two releases whole on the phone and the third in part, the older of the two opened.

And when the caches of the browser failed, the net failed with them, with a network that worked.

## Options

1. **The network first, for a page and its files together.** The script would have to know what a page is made of, and
   the opening still waits for the network.
2. **From the phone, as when nothing went wrong.**

## Decision

Option 2. A page and its files are the ones on the phone, of the last release that is there whole, and nobody waits. The
network gives what the phone does not have, and everything when the caches fail.

Which release is the last one whole, Angular's worker notes down for itself, once every file of it has arrived. The
script ([service-worker.js](../../client/public/service-worker.js)) reads that note.

## Consequences

- An app opens in one way, whatever happened to the last release, and there is no limit of time to choose.
- After a release in part, on a line that works again, the new one is on the screen a second or two after the opening,
  as every time, and not with it.
- The script knows three names that are Angular's: where the note is, and what the cache of a release is called. If a
  new Angular changes them, after a release in part a page opens from the network, as with Angular's worker alone, and
  the spec, which runs that worker, fails.
- Checked by the spec of `public/service-worker.js`, and in Chrome on the build, with seven troubles of the network
  after a release in part, and with the move from the script before it. A real iPhone is still to be tried.
