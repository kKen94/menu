import { spawnSync } from 'node:child_process';
import {
  appendFileSync,
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const REPO_ROOT = resolve(import.meta.dirname, '../../..');

/** The stand-ins for docker and curl, which come before the real ones in the PATH. */
const FAKES = resolve(import.meta.dirname, '../scripts/fakes');

/** What the server has from the repo: scripts/update.sh compares these files with every new commit. */
export const SERVER_FILES = ['compose.yaml', 'scripts/backup.sh', 'scripts/restore.sh', 'scripts/update.sh'] as const;

/** The release the server runs at first, and two later ones: commits, as forty digits. */
export const COMMITS = { running: 'a'.repeat(40), next: 'b'.repeat(40), later: 'c'.repeat(40) } as const;

/** How a run of scripts/update.sh ended. */
export interface UpdateRun {
  /** Its exit code: 0 when there is nothing for a person to look at. */
  code: number | null;
  /** What it said to the monitor, `status=… msg=…`; one report per run, or none. */
  reports: string[];
  /** The calls it made to docker, in order. */
  dockerCalls: string[];
  /** Everything it printed. */
  output: string;
}

/** A server's folder, set up as README.md says, with a world around it that a spec changes through files. */
export interface FakeServer {
  /** The server's folder, the one with compose.yaml. */
  folder: string;
  /** Runs scripts/update.sh once, as the server's scheduler does. */
  run: () => UpdateRun;
  /** Writes a file of the world, which the stand-ins read (__tests__/scripts/fakes). */
  setWorld: (file: string, text: string) => void;
  /** Takes a file of the world away. */
  unsetWorld: (file: string) => void;
  /** Reads a file of the world; `''` when it is not there. */
  world: (file: string) => string;
  /** Publishes a commit on `main`: GitHub names it, and its image is there. */
  publish: (commit: string) => void;
  /** Reads the commit `.env` names. */
  commitInEnv: () => string;
  /** Makes a file of the server's folder as old as the given hours. */
  age: (file: string, hours: number) => void;
  /** Deletes the folder and its world. */
  drop: () => void;
}

/**
 * @param commit - a commit, as forty digits.
 * @returns the line of `.env` that runs its release: the stand-in for docker makes the digest from the commit.
 */
function releaseLine(commit: string): string {
  return `MENU_IMAGE=ghcr.io/owner/menu:${commit}@sha256:${commit}${'0'.repeat(24)}`;
}

/**
 * Sets up a server that runs `COMMITS.running`, the newest commit, with everything working around it.
 *
 * @returns the server; the caller drops it.
 */
export function createFakeServer(): FakeServer {
  const root = mkdtempSync(join(tmpdir(), 'menu-server-'));
  const folder = join(root, 'server');
  const world = join(root, 'world');
  for (const file of SERVER_FILES) {
    for (const copy of [join(folder, file), join(world, 'repo', file)]) {
      // The same modes on every machine, whatever its umask: the script refuses files that others can change.
      mkdirSync(dirname(copy), { recursive: true, mode: 0o755 });
      cpSync(join(REPO_ROOT, file), copy);
      chmodSync(copy, 0o644);
    }
  }
  const setWorld = (file: string, text: string): void => {
    mkdirSync(dirname(join(world, file)), { recursive: true });
    writeFileSync(join(world, file), text);
  };
  const readWorld = (file: string): string =>
    existsSync(join(world, file)) ? readFileSync(join(world, file), 'utf8') : '';
  writeFileSync(
    join(folder, '.env'),
    `${releaseLine(COMMITS.running)}\nMENU_DB_PASSWORD=a-password\nMENU_HEARTBEAT_URL=https://monitor.test/api/push/a-token?status=up&msg=OK\n`,
    { mode: 0o600 },
  );
  setWorld('newest', COMMITS.running);
  setWorld('running', COMMITS.running);
  setWorld('images', `${COMMITS.running}\n`);
  setWorld('backup-health', 'healthy');
  for (const file of ['published', 'broken', 'mislabelled']) setWorld(file, '');

  return {
    folder,
    run: (): UpdateRun => {
      for (const file of ['docker-calls', 'curl-calls', 'reports', 'report-address']) setWorld(file, '');
      const { status, stdout, stderr } = spawnSync('bash', [join(folder, 'scripts/update.sh')], {
        // The system's folders come after the stand-ins; nothing else of this machine's environment gets in.
        env: { PATH: `${FAKES}:/usr/bin:/bin`, FAKE_WORLD: world },
        encoding: 'utf8',
        // A script that never ends fails its test, instead of holding the whole run.
        timeout: 60_000,
        killSignal: 'SIGKILL',
      });
      const linesOf = (file: string): string[] => readWorld(file).split('\n').filter(Boolean);
      return {
        code: status,
        reports: linesOf('reports'),
        dockerCalls: linesOf('docker-calls').map(line => line.trim()),
        output: `${stdout}${stderr}`,
      };
    },
    setWorld,
    unsetWorld: (file): void => rmSync(join(world, file), { force: true }),
    world: readWorld,
    publish: (commit): void => {
      setWorld('newest', commit);
      appendFileSync(join(world, 'published'), `${commit}\n`);
    },
    commitInEnv: (): string =>
      /^MENU_IMAGE=[^:]+:([0-9a-f]+)@/m.exec(readFileSync(join(folder, '.env'), 'utf8'))?.[1] ?? '',
    age: (file, hours): void => {
      const then = new Date(Date.now() - hours * 3_600_000);
      utimesSync(join(folder, file), then, then);
    },
    drop: (): void => rmSync(root, { recursive: true, force: true }),
  };
}
