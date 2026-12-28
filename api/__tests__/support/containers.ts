/**
 * Ryuk, the container Testcontainers starts to remove the test containers even when a run is killed. It mounts the
 * Docker socket, so it runs pinned by digest, as Postgres does: a tag can be moved to other code. An upgrade of
 * Testcontainers that wants a newer Ryuk changes it here.
 */
export const RYUK_IMAGE =
  'testcontainers/ryuk:0.14.0@sha256:7c1a8a9a47c780ed0f983770a662f80deb115d95cce3e2daa3d12115b8cd28f0';

/** The database with every migration applied, which each spec's database is copied from. */
export const TEMPLATE_DATABASE = 'menu_migrated';
