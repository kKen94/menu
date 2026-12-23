# 0010. Where and how it runs: docker compose, with the image built by the CI

- **Status:** accepted, 2026-12-14; docker compose since 2026-12-13; the manual release is superseded by
  [0017](0017-releases-reach-the-server-by-themselves.md)
- **Constraints:** self-hosted, zero cost, light at rest, movable

## Context

It runs self-hosted, on a small server shared with other services, behind a reverse proxy with Authelia. At times the
CPU is maxed out. It must cost nothing, and one day it must be able to move to another machine.

## Options

Shape of the stack:

1. **Two services:** `app`, a Node process that serves the pages, the APIs and the MCP server, and `db`, the Postgres.
2. **Three services:** an nginx for the pages, `api` and `db`. One more piece, for negligible traffic.
3. **Everything on the host, without containers.** No isolation, and moving it means redoing the installation.

Where the image comes from:

- **a. The CI builds it** and publishes it to GitHub Container Registry, free for public images; the server downloads
  it.
- **b. The server builds it,** from the code. The toolchain is needed on the server, and the build weighs exactly where
  the CPU is already full.

## Decision

Option 1, with option a:

- Koa serves the Angular app's files, the APIs under `/api` and the MCP server under `/mcp`;
- the image is multi-architecture (amd64 and arm64) and has one tag per commit; the compose file runs it by digest,
  which the server's `.env` sets: the repo's compose file cannot hold the digest of an image built after its commit;
- the backup is one more service, with the same Postgres image ([0011](0011-backup-and-restore.md));
- the release is manual: change the digest in `.env`, run `docker compose up --detach --wait`, then the smoke test,
  which the CI has already run on the image before publishing it.

## Consequences

- A single Node process, with memory and CPU limits in the compose file.
- The app runs as a non-root user, with a read-only filesystem and a healthcheck.
- The database exposes no ports outside the compose network.
- To move it to another machine, the same compose file, the secrets and the restore of the latest backup are enough.
- Which machine hosts it is not written in the repo.
