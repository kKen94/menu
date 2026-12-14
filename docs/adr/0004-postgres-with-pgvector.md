# 0004. Postgres with pgvector

- **Status:** accepted, 2026-12-13
- **Criteria:** R1, R3, R4, D1

## Context

Recipes are saved in fields, filtered (R3) and also searched by meaning (R4); alongside them are the weekly plan and the
outcomes. There are one or two users, the service has to live for years, and the data has a daily backup.

## Options

1. **Postgres with the pgvector extension.** Filters, text and vectors in the same database, with one more service in
   the stack.
2. **SQLite with a vector extension.** One file and no extra service, but fewer tools for hot backup and for vector
   search.
3. **A document database, plus a separate vector index.** Two pieces to keep in sync.

## Decision

Option 1, chosen on 2026-12-13 as the safest: a Postgres of its own, with the pgvector project's image. The version is
in [0009](0009-base-versions.md).

## Consequences

- The schema changes only through versioned migrations ([0005](0005-data-access-with-drizzle.md)).
- A single query can combine filters and meaning: "Japanese, under 30 minutes" together with "something light with
  fish".
- The backup is a `pg_dump`, which can also be restored on another machine ([0011](0011-backup-and-restore.md)).
- The stack has one more service, `db`, with a volume and a healthcheck ([0010](0010-docker-compose-and-release.md)).
