# 0009. The base versions: Node 26, TypeScript 6.0, Postgres 18

- **Status:** accepted, 2026-12-14
- **Constraints:** years of life, a single person

## Context

The service has to live for years. Data as of 2026-12-14:

- **Node.js:** 24 has been in maintenance since 2026-10-20 and is out of support from 2028-04-30. Node 26 has been
  active LTS since 2026-10-28, with support until 2029-04-30
  ([Node.js release schedule](https://github.com/nodejs/Release#release-schedule)). Today it is at 26.15.0.
- **Angular 22.3** accepts Node 26 (`>=26.0.0` in its `engines`) and TypeScript only `>=6.0 <6.1`, while TypeScript is
  already at 7.0.
- **Postgres:** 18 is at 18.7; 19 is at its first version, 19.0.

## Options

- Node 24 or Node 26.
- TypeScript 6.0, or 7, which Angular does not accept yet.
- Postgres 18, or 19.

## Decision

- **Node 26 LTS,** which lasts one year longer than 24.
- **TypeScript 6.0 across the whole monorepo,** locked by Angular: the move to 7 happens when Angular accepts it.
- **Postgres 18 with pgvector 0.8:** 19 waits for a few bug-fix releases, and so does pgvector 1.0, out on 2026-12-08.
  The image is `pgvector/pgvector`, pinned by digest.
- **Koa 3, not Express.** routing-controllers 0.11.3, the latest version (August 2025), declares Koa 3 but Express 4,
  which only gets fixes until December 2027 ([Express](https://expressjs.com/en/support/)). The cost: the MCP SDK has a
  package for Express but not for Koa, so the one for Node is used (`@modelcontextprotocol/node`), with the Host and
  Origin checks wired by hand.

## Consequences

- `.nvmrc` and `engines` say 26, and the CI uses the version in `.nvmrc`.
- The base image is the official Node 26 image in the Debian slim variant, pinned by digest. Debian and not Alpine,
  because ONNX Runtime, which semantic search needs, requires glibc ([0012](0012-semantic-search.md)).
- TypeScript is a locked dependency: when Angular accepts 7, an ADR is written that supersedes this one.
- The move to Postgres 19 is done with a tested dump and restore ([0011](0011-backup-and-restore.md)).
