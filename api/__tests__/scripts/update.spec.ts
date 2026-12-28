import { chmodSync, existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { COMMITS, SERVER_FILES } from '../mocks/release.mock.ts';
import { SHORT_COMMITS } from '../mocks/release.mock.ts';
import type { FakeServer, UpdateRun } from '../support/fake-server.ts';
import { createFakeServer } from '../support/fake-server.ts';

/**
 * @param run - a run of the script.
 * @returns the calls that change something on the server: a copy of the database, a start, a deleted image.
 */
function changesOf(run: UpdateRun): string[] {
  return run.dockerCalls
    .filter(call => /^compose (?:up|exec -T backup)|^image rm/.test(call))
    .map(call =>
      call.replace('compose exec -T backup bash /scripts/backup.sh ', '').replace(/ --detach.* app$/, ' app'),
    );
}

// The script runs for real, in bash, in a folder of its own; docker and curl are stand-ins (__tests__/scripts/fakes). It
// starts dozens of programs, so a test gets the time a slow machine takes; one that never ends is stopped sooner, by
// `server.run()`.
describe('Given a server that scripts/update.sh keeps on the newest release', { timeout: 120_000 }, () => {
  let server: FakeServer;

  beforeEach(() => {
    server = createFakeServer();
  });

  afterEach(() => {
    server.drop();
  });

  /**
   * @returns the log of what the updates did.
   */
  function updateLog(): string {
    return readFileSync(join(server.folder, 'update-state/update.log'), 'utf8');
  }

  describe('When the server already runs the newest commit', () => {
    it('Then the run changes nothing, and tells the monitor that all is well', () => {
      expect.assertions(4);

      const run = server.run();

      expect(run.code).toBe(0);
      expect(run.reports).toEqual([`status=up msg=On the newest release, ${SHORT_COMMITS.running}`]);
      expect(changesOf(run)).toEqual([]);
      expect(existsSync(join(server.folder, 'update-state/update.log'))).toBe(false);
    });

    it('Then an app that does not answer is reported, and left as it is: somebody may have stopped it on purpose', () => {
      expect.assertions(3);
      server.unsetWorld('running');

      const run = server.run();

      expect(run.code).toBe(1);
      expect(run.reports).toEqual([
        `status=down msg=The app does not answer as release ${SHORT_COMMITS.running}, the one in .env`,
      ]);
      expect(changesOf(run)).toEqual([]);
    });
  });

  describe('When a newer commit has its image', () => {
    it('Then the run copies the database, starts the new release, and says so', () => {
      expect.assertions(5);
      server.publish(COMMITS.next);

      const run = server.run();

      expect(run.code).toBe(0);
      expect(run.reports).toEqual([`status=up msg=Released ${SHORT_COMMITS.next}`]);
      expect(changesOf(run)).toEqual([`take before-${SHORT_COMMITS.next}`, 'compose up app']);
      expect(server.commitInEnv()).toBe(COMMITS.next);
      expect(updateLog()).toMatch(
        new RegExp(`^[\\d-]+ [\\d:]+ Released ${SHORT_COMMITS.next}, after ${SHORT_COMMITS.running}\\n$`),
      );
    });

    it('Then .env pins the release by its digest, keeps its other lines, and stays closed to other users', () => {
      expect.assertions(2);
      server.publish(COMMITS.next);

      server.run();

      expect(readFileSync(join(server.folder, '.env'), 'utf8').split('\n').slice(0, 2)).toEqual([
        `MENU_IMAGE=ghcr.io/owner/menu:${COMMITS.next}@sha256:${COMMITS.next}${'0'.repeat(24)}`,
        'MENU_DB_PASSWORD=a-password',
      ]);
      expect(statSync(join(server.folder, '.env')).mode & 0o777).toBe(0o600);
    });

    it('Then two releases later the oldest image is deleted, and the way back is kept', () => {
      expect.assertions(2);
      server.publish(COMMITS.next);
      server.run();
      server.publish(COMMITS.later);

      const run = server.run();

      expect(changesOf(run)).toContain(`image rm id-of-${COMMITS.running}`);
      expect(server.world('images').split('\n').filter(Boolean)).toEqual([COMMITS.next, COMMITS.later]);
    });
  });

  describe('When there is something to wait for', () => {
    it.each([
      ['the image of the newest commit', (): void => server.setWorld('newest', COMMITS.next), 'There is no image'],
      ['GitHub, which does not answer', (): void => server.unsetWorld('newest'), 'GitHub does not say'],
      ['GitHub, which answers something else', (): void => server.setWorld('newest', '<html>'), 'GitHub does not say'],
    ])('Then the run waits for %s without a fault, and for more than a day with one', (_case, arrange, reason) => {
      expect.assertions(6);
      arrange();

      const first = server.run();
      server.age('update-state/current', 25);
      const aDayLater = server.run();

      expect(first.code).toBe(0);
      expect(first.reports).toEqual([expect.stringContaining(`status=up msg=${reason}`)]);
      expect(aDayLater.code).toBe(1);
      expect(aDayLater.reports).toEqual([expect.stringMatching(`^status=down msg=${reason}.*more than a day$`)]);
      expect([...changesOf(first), ...changesOf(aDayLater)]).toEqual([]);
      expect(server.commitInEnv()).toBe(COMMITS.running);
    });

    it('Then a day of waiting counts from the last time the server was on the newest commit', () => {
      expect.assertions(2);
      server.run();
      server.age('update-state/current', 25);
      server.run();
      server.setWorld('newest', COMMITS.next);

      const run = server.run();

      expect(run.code).toBe(0);
      expect(run.reports).toEqual([expect.stringContaining('status=up')]);
    });
  });

  describe('When the new commit changes what only a person installs', () => {
    it.each(SERVER_FILES)('Then a different %s stops the release, and the report names it', file => {
      expect.assertions(4);
      server.publish(COMMITS.next);
      server.setWorld(`repo/${file}`, 'something new\n');

      const run = server.run();

      expect(run.code).toBe(1);
      expect(run.reports).toEqual([
        `status=down msg=Release ${SHORT_COMMITS.next} waits for a person, to install: ${file}`,
      ]);
      expect(changesOf(run)).toEqual([]);
      expect(server.commitInEnv()).toBe(COMMITS.running);
    });
  });

  describe('When the copy of the database before the release fails', () => {
    it('Then nothing is released, and the next run tries again', () => {
      expect.assertions(4);
      server.publish(COMMITS.next);
      server.setWorld('copy-fails', '');

      const failed = server.run();
      server.unsetWorld('copy-fails');
      const next = server.run();

      expect(failed.reports).toEqual([
        `status=down msg=Release ${SHORT_COMMITS.next} waits: the copy of the database before it failed`,
      ]);
      expect(changesOf(failed)).toEqual([`take before-${SHORT_COMMITS.next}`]);
      expect(next.reports).toEqual([`status=up msg=Released ${SHORT_COMMITS.next}`]);
      expect(server.commitInEnv()).toBe(COMMITS.next);
    });
  });

  describe('When the new release does not work', () => {
    it.each([
      ['does not start', 'broken'],
      ['answers as another version', 'mislabelled'],
    ])('Then one that %s is undone, and that commit is not tried again', (_case, fault) => {
      expect.assertions(7);
      server.publish(COMMITS.next);
      server.setWorld(fault, `${COMMITS.next}\n`);
      const report = `status=down msg=Release ${SHORT_COMMITS.next} did not start. ${SHORT_COMMITS.running} is back, until there is a newer commit`;

      const run = server.run();
      const runAfter = server.run();

      expect(run.code).toBe(1);
      expect(run.reports).toEqual([report]);
      expect(server.commitInEnv()).toBe(COMMITS.running);
      expect(server.world('running').trim()).toBe(COMMITS.running);
      expect(runAfter.reports).toEqual([report]);
      expect(changesOf(runAfter)).toEqual([]);
      expect(updateLog().match(/did not start\. /g), 'the log says it once').toHaveLength(1);
    });

    it('Then the log keeps the last lines of the app that did not start', () => {
      expect.assertions(1);
      server.publish(COMMITS.next);
      server.setWorld('broken', `${COMMITS.next}\n`);

      server.run();

      expect(updateLog()).toContain('the reason it did not start');
    });

    it('Then a newer commit is released', () => {
      expect.assertions(3);
      server.publish(COMMITS.next);
      server.setWorld('broken', `${COMMITS.next}\n`);
      server.run();
      server.publish(COMMITS.later);

      const run = server.run();

      expect(run.reports).toEqual([`status=up msg=Released ${SHORT_COMMITS.later}`]);
      expect(existsSync(join(server.folder, 'update-state/failed'))).toBe(false);
      expect(server.run().reports).toEqual([`status=up msg=On the newest release, ${SHORT_COMMITS.later}`]);
    });

    it('Then, when the one before does not start either, the report says that the app is down', () => {
      expect.assertions(2);
      server.publish(COMMITS.next);
      server.setWorld('broken', `${COMMITS.next}\n${COMMITS.running}\n`);

      const run = server.run();

      expect(run.code).toBe(1);
      expect(run.reports).toEqual([
        `status=down msg=The app is down: release ${SHORT_COMMITS.next} did not start, and ${SHORT_COMMITS.running} does not either`,
      ]);
    });
  });

  describe('When a run is killed while the new release starts', () => {
    it('Then the next run finishes the release', () => {
      expect.assertions(4);
      server.publish(COMMITS.next);
      server.setWorld('power-cut', '');

      const killed = server.run();
      const next = server.run();

      expect(killed.code).toBeNull();
      expect(killed.reports).toEqual([]);
      expect(next.reports).toEqual([`status=up msg=Released ${SHORT_COMMITS.next}`]);
      expect(server.world('running').trim()).toBe(COMMITS.next);
    });

    it('Then the next run undoes the release, when it does not work', () => {
      expect.assertions(3);
      server.publish(COMMITS.next);
      server.setWorld('power-cut', '');
      server.run();
      server.setWorld('broken', `${COMMITS.next}\n`);

      const next = server.run();

      expect(next.reports).toEqual([
        expect.stringContaining(`status=down msg=Release ${SHORT_COMMITS.next} did not start.`),
      ]);
      expect(server.commitInEnv()).toBe(COMMITS.running);
      expect(server.world('running').trim()).toBe(COMMITS.running);
    });

    it('Then a release undone only in .env is undone in the containers too', () => {
      expect.assertions(2);
      const release =
        readFileSync(join(server.folder, '.env'), 'utf8').split('\n')[0]?.replace('MENU_IMAGE=', '') ?? '';
      server.publish(COMMITS.next);
      server.run();
      server.publish(COMMITS.running);
      server.setWorld('broken', `${COMMITS.next}\n`);
      writeFileSync(join(server.folder, 'update-state/previous'), `${release}\n`);
      const env = readFileSync(join(server.folder, '.env'), 'utf8');
      writeFileSync(join(server.folder, '.env'), env.replace(/^MENU_IMAGE=.*$/m, `MENU_IMAGE=${release}`));

      const run = server.run();

      expect(run.reports).toEqual([`status=up msg=On the newest release, ${SHORT_COMMITS.running}`]);
      expect(existsSync(join(server.folder, 'update-state/previous'))).toBe(false);
    });
  });

  describe('When the copies of the database have stopped', () => {
    it.each([
      ['unhealthy', 'The newest copy of the database is too old: docker compose logs backup says why'],
      ['', 'No copies of the database are being taken: the backup service is not running'],
    ])('Then a backup service that is "%s" turns a good run into a fault', (health, message) => {
      expect.assertions(2);
      if (health === '') server.unsetWorld('backup-health');
      else server.setWorld('backup-health', health);

      const run = server.run();

      expect(run.code).toBe(1);
      expect(run.reports).toEqual([`status=down msg=${message}`]);
    });

    it('Then a backup service that is still starting is no fault', () => {
      expect.assertions(1);
      server.setWorld('backup-health', 'starting');

      expect(server.run().reports).toEqual([expect.stringContaining('status=up')]);
    });
  });

  describe('When another run is at work', () => {
    it('Then this one leaves without a word to the monitor', () => {
      expect.assertions(4);
      server.run();
      writeFileSync(join(server.folder, 'update-state/lock'), `${process.pid}\n`);

      const run = server.run();

      expect(run.code).toBe(0);
      expect(run.reports).toEqual([]);
      expect(run.dockerCalls).toEqual([]);
      expect(existsSync(join(server.folder, 'update-state/lock'))).toBe(true);
    });

    it.each([
      ['whose process is gone', (): void => undefined, 999_999_999],
      ['that is two hours old', (): void => server.age('update-state/lock', 3), process.pid],
    ])('Then a lock %s does not stop it', (_case, arrange, owner) => {
      expect.assertions(2);
      server.run();
      writeFileSync(join(server.folder, 'update-state/lock'), `${owner}\n`);
      arrange();

      expect(server.run().reports).toEqual([expect.stringContaining('status=up')]);
      expect(existsSync(join(server.folder, 'update-state/lock'))).toBe(false);
    });
  });

  describe('When somebody else can change what the script runs', () => {
    it.each(['.', '.env', 'compose.yaml', 'scripts', 'scripts/backup.sh'])('Then an open %s stops the run', file => {
      expect.assertions(3);
      server.publish(COMMITS.next);
      chmodSync(join(server.folder, file), 0o777);

      const run = server.run();

      expect(run.code).toBe(1);
      expect(run.reports).toEqual([expect.stringMatching(`can change ${file.replace('.', '\\.')}: nothing was done$`)]);
      expect(run.dockerCalls).toEqual([]);
    });
  });

  describe('When the run cannot do its work', () => {
    it('Then a Docker that does not answer is reported, whatever the run was doing', () => {
      expect.assertions(2);
      server.setWorld('docker-is-down', '');

      const run = server.run();

      expect(run.code).toBe(1);
      expect(run.reports).toEqual([expect.stringContaining('status=down')]);
    });

    it('Then a command that fails where none should is reported with its exit code', () => {
      expect.assertions(2);
      server.setWorld('compose-is-broken', '');

      const run = server.run();

      expect(run.code).toBe(15);
      expect(run.reports).toEqual(['status=down msg=The update stopped where it should not have, with exit code 15']);
    });

    it('Then a MENU_IMAGE that is not pinned to a release is reported', () => {
      expect.assertions(2);
      writeFileSync(
        join(server.folder, '.env'),
        'MENU_IMAGE=menu:local\nMENU_HEARTBEAT_URL=https://monitor.test/api/push/a-token\n',
      );

      const run = server.run();

      expect(run.reports).toEqual([expect.stringContaining('status=down msg=MENU_IMAGE in .env is not a release')]);
      expect(changesOf(run)).toEqual([]);
    });
  });

  describe('When it tells the monitor how it went', () => {
    it('Then the address, which holds a token, is not among the arguments anybody can read', () => {
      expect.assertions(2);

      server.run();

      expect(server.world('report-address')).toBe('url = "https://monitor.test/api/push/a-token"\n');
      expect(server.world('curl-calls')).not.toContain('a-token');
    });

    it('Then a monitor that does not take the report does not change how the run ends', () => {
      expect.assertions(2);
      server.setWorld('monitor-is-down', '');

      const run = server.run();

      expect(run.code).toBe(0);
      expect(run.output).toContain('The monitor did not take the report.');
    });

    it('Then without an address the run only prints it', () => {
      expect.assertions(3);
      const env = readFileSync(join(server.folder, '.env'), 'utf8');
      writeFileSync(join(server.folder, '.env'), env.replace(/^MENU_HEARTBEAT_URL=.*\n/m, ''));

      const run = server.run();

      expect(run.code).toBe(0);
      expect(run.reports).toEqual([]);
      expect(run.output).toBe(`On the newest release, ${SHORT_COMMITS.running}\n`);
    });
  });
});
