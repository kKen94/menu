# Architecture decisions (ADR)

An ADR (Architecture Decision Record) is one page per decision: the context, the options, the choice and the
consequences. It avoids reopening, or silently undoing, a choice whose reason has been lost.

- **The number never changes.** A decision that changes is not rewritten: a new one is written, and the old one becomes
  "superseded by NNNN".
- **Statuses:** _proposed_ (waiting for a yes), _accepted_, _superseded by NNNN_, _rejected_.
- **The code cites the decision where it matters,** for example `// ADR 0014: plan days have no time of day`.
- **The criteria and constraints** cited in the ADRs (R1, M1, D1…) are the ones in
  [idea, criteria and constraints](../idea-criteria-constraints.md).

| No.                                                     | Decision                                                         | Status                                  |
| ------------------------------------------------------- | ---------------------------------------------------------------- | --------------------------------------- |
| [0001](0001-development-method.md)                      | The development method: checks from the first commit             | accepted, 2026-12-13                    |
| [0002](0002-npm-workspaces-monorepo.md)                 | A monorepo with npm workspaces                                   | accepted, 2026-12-13                    |
| [0003](0003-contract-first.md)                          | The contract before the code                                     | accepted, 2026-12-13                    |
| [0004](0004-postgres-with-pgvector.md)                  | Postgres with pgvector                                           | accepted, 2026-12-13                    |
| [0005](0005-data-access-with-drizzle.md)                | How the api talks to the database: Drizzle                       | accepted, 2026-12-14                    |
| [0006](0006-mcp-server-inside-api.md)                   | The MCP server inside the api                                    | accepted, 2026-12-13                    |
| [0007](0007-authelia-and-mcp-token.md)                  | Who gets in: Authelia for the app, a token for the MCP server    | accepted, 2026-12-13                    |
| [0008](0008-angular-tailwind-pwa-ui.md)                 | The interface: zoneless Angular 22, Tailwind 4 and PWA           | accepted, 2026-12-13                    |
| [0009](0009-base-versions.md)                           | The base versions: Node 26, TypeScript 6.0, Postgres 18          | accepted, 2026-12-14                    |
| [0010](0010-docker-compose-and-release.md)              | Where and how it runs: docker compose, image built by the CI     | accepted, 2026-12-14; the release: 0017 |
| [0011](0011-backup-and-restore.md)                      | Backup and restore                                               | accepted, 2026-12-14                    |
| [0012](0012-semantic-search.md)                         | Semantic search                                                  | superseded by 0021                      |
| [0013](0013-bring-with-dedicated-account.md)            | Bring directly, with a dedicated account                         | superseded by 0018                      |
| [0014](0014-plan-days-without-time.md)                  | Weekly plan days have no time of day                             | accepted, 2026-12-14                    |
| [0015](0015-timers-last.md)                             | Timers last                                                      | accepted, 2026-12-14; the test: 0022    |
| [0016](0016-readable-recipe-ids.md)                     | Recipe ids are readable, and never change                        | accepted, 2026-12-27                    |
| [0017](0017-releases-reach-the-server-by-themselves.md) | Releases reach the server by themselves                          | accepted, 2026-12-23                    |
| [0018](0018-shopping-list-in-the-app.md)                | The shopping list lives in the app                               | accepted, 2026-12-27; the opening: 0027 |
| [0019](0019-weekly-plan.md)                             | The weekly plan                                                  | accepted, 2026-12-27                    |
| [0020](0020-outcomes.md)                                | How a recipe turned out                                          | accepted, 2026-12-27                    |
| [0021](0021-search-words.md)                            | The search finds by words that say what a recipe is like         | accepted, 2026-12-27                    |
| [0022](0022-timers-and-alarms.md)                       | A timer lives in the page, and the server rings for it           | accepted, 2026-12-27; see 0024          |
| [0023](0023-an-open-app-moves-to-the-new-release.md)    | An open app moves to the new release by itself                   | accepted, 2026-12-27; see 0027          |
| [0024](0024-home-assistant-shows-the-timers.md)         | Home Assistant shows the timers, and rings for them              | accepted, 2026-12-27; see 0029          |
| [0025](0025-the-settings.md)                            | The settings: a device keeps its own, the server the ones of all | accepted, 2026-12-27                    |
| [0026](0026-the-grams-of-protein-of-a-recipe.md)        | A recipe says about how many grams of protein it gives           | accepted, 2026-12-28                    |
| [0027](0027-every-page-opens-from-the-phone.md)         | Every page opens from the copy on the phone                      | accepted, 2026-12-28; the limit: 0028   |
| [0028](0028-after-a-release-in-part.md)                 | After a release in part, too, every page opens from the phone    | accepted, 2026-12-28                    |
| [0029](0029-the-timer-of-the-iphone.md)                 | On an iPhone a timer can be the phone's own                      | accepted, 2026-12-29                    |

The map of the modules, their dependencies and the folders are in [architecture](../architecture.md).

## Template for a new ADR

Copy it into the file `NNNN-short-title.md`, with the next number, and add a row to the table.

```markdown
# NNNN. Short title, as a sentence

- **Status:** proposed, YYYY-MM-DD
- **Criteria:** the ones the decision touches, for example R1, M3

## Context

The problem and the constraints that matter, with numbers where there are any.

## Options

1. **The simplest one that meets the constraints.** Pros and cons.
2. **Another one.** Pros and cons.

## Decision

Which option, and why in one line.

## Consequences

- What becomes easier and what becomes harder.
- What is checked, and with which test or rule.
```
