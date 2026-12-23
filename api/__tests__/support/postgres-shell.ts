import { spawnSync } from 'node:child_process';
import { inject } from 'vitest';

/** How a command in the container of the test Postgres ended. */
export interface ShellRun {
  /** Its exit code. */
  code: number | null;
  /** What it printed, errors included. */
  output: string;
}

/**
 * Runs bash in the container of the test Postgres, as the `backup` service of compose.yaml does: in the same image, as
 * the user `postgres`, with the repo's scripts under /scripts.
 *
 * @param script - what bash runs.
 * @param options - `database`, the one the scripts copy, and `folder`, where they keep the copies.
 * @returns how it ended.
 */
export function runInPostgres(script: string, options: { database: string; folder: string }): ShellRun {
  const environment = {
    PGHOST: '/var/run/postgresql',
    PGUSER: new URL(inject('postgresAdminUrl')).username,
    PGDATABASE: options.database,
    BACKUP_DIR: options.folder,
    TZ: 'Europe/Rome',
  };
  const { status, stdout, stderr } = spawnSync(
    'docker',
    [
      'exec',
      '--user=postgres',
      ...Object.entries(environment).map(([name, value]) => `--env=${name}=${value}`),
      inject('postgresContainerId'),
      ...['bash', '-o', 'errexit', '-o', 'nounset', '-o', 'pipefail', '-c', script],
    ],
    // A script that never ends fails its test, instead of holding the whole run.
    { encoding: 'utf8', timeout: 60_000 },
  );
  return { code: status, output: `${stdout}${stderr}` };
}
