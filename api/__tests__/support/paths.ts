import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';

// Where the tests find the files they read.

export const REPO_ROOT = resolve(import.meta.dirname, '../../..');
export const API_DIR = join(REPO_ROOT, 'api');
export const API_SRC = join(API_DIR, 'src');
export const DTO_SRC = join(REPO_ROOT, 'dto/src');

/** The migrations the build ships. */
export const MIGRATIONS = join(API_SRC, 'db/migrations');

/** The scripts that release, copy and restore: they run in the image Postgres runs in, as in compose.yaml. */
export const SCRIPTS = join(REPO_ROOT, 'scripts');

/** The stand-ins for the programs those scripts call. */
export const FAKES = join(API_DIR, '__tests__/scripts/fakes');

/** compose.dev.yaml, whose image the tests run: development, tests and production use the same Postgres. */
export const COMPOSE_DEV = join(REPO_ROOT, 'compose.dev.yaml');

/** drizzle-kit's command line, found the way Node finds the package, wherever npm installed it. */
export const DRIZZLE_KIT = join(dirname(createRequire(join(API_DIR, 'package.json')).resolve('drizzle-kit')), 'bin.js');

/**
 * drizzle.config.ts with one setting changed, so each fixture goes through the same settings as the real checks: a
 * schema with one table more than the migrations, and a migrations folder with two migrations from the same parent.
 */
export const ONE_MORE_TABLE = '__tests__/architecture/fixtures/one-more-table.config.ts';
export const PARALLEL_MIGRATIONS = '__tests__/architecture/fixtures/parallel-migrations.config.ts';

/** The specs that query a real Postgres: they run in the `database` project, which starts one for them. */
export const DATABASE_SPECS = [
  '__tests__/db/**/*.spec.ts',
  '__tests__/repositories/**/*.spec.ts',
  '__tests__/scripts/**/*.db.spec.ts',
];
