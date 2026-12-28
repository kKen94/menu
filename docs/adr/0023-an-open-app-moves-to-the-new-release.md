# 0023. An open app moves to the new release by itself

- **Status:** accepted, 2026-12-27; an app that opens does it too, since [0027](0027-every-page-opens-from-the-phone.md)
- **Criteria:** A3, A5

## Context

A release reaches the server by itself ([0017](0017-releases-reach-the-server-by-themselves.md)), and then waits for the
phone. An iPhone keeps an installed app in memory and gives it back without loading anything, for days, and the service
worker looks for a new release only when a page loads. Whoever wants it has to close the app and open it again, and
nothing says so.

Starting again takes something away, though: what the page holds in memory alone, its place in a list, and the right to
play a sound, which a browser gives a page only after a touch. Without a network it also brings back an empty page.

## Options

1. **A line that says there is a new version, with a button.** Nothing is lost, and the app asks to be looked after.
2. **Starting again as soon as there is one.** Always the newest, and the page goes away under the eyes of whoever is
   reading a step, or writing.
3. **Starting again by itself when it goes unnoticed,** and waiting while something would be lost.
4. **Option 3, asking the server every minute too.** A release would also reach an app that is open and still: the one
   of whoever is cooking, where it should come last.

## Decision

Option 3.

- **The page and the api each say their release.** The image writes it in the page, and every answer of the api carries
  it in the header `X-Release`, a refusal included. No request is made for this: a page asks for its data again when it
  comes back into view. The header is under `/api` alone, behind the login: `/mcp` answers whoever calls it.
- **The app first downloads the new release,** through the service worker, and then waits for its moment.
- **The moments are two.** When the person comes back to the app, once the api has answered and before they touch
  anything: the same page returns, at the same height. And when they go to another section, which opens from its top
  anyway. Opening a recipe is not one, and neither is going back: a list would lose its place.
- **It waits while something would be lost:** a timer that has to sound, words not sent yet, a change on its way, to try
  again or that can still be taken back, a field being written in, a fold that is open. A piece of the app that holds
  something in memory alone says it with `holdAppWhile`. What is in the browser or in the address is safe.
- **Without a network it stays as it is:** an answer that is lost takes away what was known of the api's release.
- **Once per release.** When the page that comes back is still the old one, the app leaves it there until the person
  leaves and comes back, so it never starts again for ever.

## Consequences

- There is one number for the page and the api: a release that changes the api alone makes the app start again too.
- On a recipe that has started again, «Indietro» leads to the list, as when it is opened by its address.
- An app of before this decision cannot do it: it is to be closed, and opened once more.
- A page that begins to hold something in memory has to say it. `holds.spec.ts` goes through what holds the app, page by
  page: a new one has its case there.
- In development the page and the api both say `dev`, and nothing starts again.
- Checked by the specs; by the smoke test, which wants one release from the page and from the api; and by hand on
  2026-12-27 in Chrome with two releases one after the other: coming back, another section, a timer, words not sent, no
  network, a slow one, and a page that never changes. A real iPhone is still to be tried.
