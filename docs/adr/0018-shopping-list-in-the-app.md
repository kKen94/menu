# 0018. The shopping list lives in the app

- **Status:** accepted, 2026-12-27; supersedes [0013](0013-bring-with-dedicated-account.md); how a page opens is
  superseded by [0027](0027-every-page-opens-from-the-phone.md)
- **Criteria:** P1, P3, P4, M2

## Context

The ingredients were to go to a list in Bring ([0013](0013-bring-with-dedicated-account.md)), through an interface Bring
does not document and with an account made for it. None of that is built yet, and what is needed is simpler: one list,
in the same app as the recipes.

The list is read in a shop, where a phone often has no network. It is written by Claude from chat and by the person in
the app, and nothing enters it on its own.

## Options

1. **A list of the app's own,** in its database, with a page that also works without a network.
2. **Bring through the interface it does not document,** as 0013 says. The list is shared with whoever uses Bring, but
   it can stop working any day, and it needs a password to keep.
3. **The list as a text,** to paste in another app. Nothing to build, and nothing to tick.

## Decision

Option 1.

- **A line is an ingredient to buy,** with the same fields a recipe gives its own. It is there for a recipe, with the
  quantity for the servings asked, or by itself, such as the paper towels.
- **Adding twice is the same as adding once.** A recipe added again replaces its own lines, and a thing written by
  itself replaces the line of the same name: a call that is repeated, because its answer got lost, never doubles the
  list. What is added again is to be bought again, so its tick comes off.
- **What is usually at home is to be checked first,** and is not among the things to buy: salt and oil, which every
  recipe asks for, would hide the rest. What turns out to be missing goes among them with a press. The app still keeps
  no pantry (P2): it does not remember what is there, and who does not look loses nothing.
- **A thing written by hand has no place in the shop:** it goes where most recipes buy it, or on the shelves.
- **A tick says how a line is, not that it changes:** "line 12 is taken". It can be sent twice, or late, with the same
  result.
- **When the shopping is done, one button takes out what is taken.** What there was to check at home for the same recipe
  goes with it, unless something is left to buy for that recipe.
- **The phone keeps the last list it saw, and the ticks the server does not have yet.** They show at once, and leave
  when the network is back.
- **The page opens without a network too, and within three seconds with a weak one.** A page that opens asks the network
  first, so an expired login and a new release are seen at once. At the back of a shop the network may neither answer
  nor fail: past three seconds it counts as missing, and the page opens from the copy on the phone.
- **What several recipes need is one row on the page,** with the quantities added up. The database keeps the lines
  apart, so taking a recipe out of the list takes out only what was there for it.

## Consequences

- No account, no password and no network request: `integrations/` is left to the embedding model.
- The nightly copy of the database holds the list too ([0011](0011-backup-and-restore.md)).
- These are the first routes of the api that write. Whoever gets past the login may use them
  ([0007](0007-authelia-and-mcp-token.md)), and a page of another site may not, even in the same browser: the api reads
  JSON alone, and a browser asks before it sends JSON to another site, a question the api never says yes to.
- With two phones in two shops, the last tick wins, and each phone sees the other's when its page comes back into view.
- The list that builds itself from the week's plan (P1) will write these same lines, when there is a plan.
- Checked by the specs of the shopping routes, of the repository on a real Postgres, and of the client's
  `ShoppingService`, which loses the network, the answers and the login half way. The opening runs on Angular's own
  service worker, in the spec of `public/service-worker.js`.
