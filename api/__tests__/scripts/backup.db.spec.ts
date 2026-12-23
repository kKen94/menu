import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { deps, initDeps } from '@deps';
import { RecipeRepository } from '@repositories';
import type { ShellRun } from '../support/postgres-shell.ts';
import { runInPostgres } from '../support/postgres-shell.ts';
import { sampleRecipe } from '../support/sample-recipe.ts';
import type { TestDatabase } from '../support/test-database.ts';
import { createTestDatabase } from '../support/test-database.ts';

/** Stand-ins for the clock and for Postgres's tools, for the specs that only look at which copies are kept. */
const STAND_INS = readFileSync(resolve(import.meta.dirname, 'fakes/postgres-tools.sh'), 'utf8');

/** Lists the copies, and whatever else is in their folders, one path per line. */
const LIST = 'cd "${BACKUP_DIR}" && find . -type f -printf "%P\\n" | sort';

/** Prints everything a database holds, tables and rows, as SQL; the two lines that change at every dump are left out. */
const CONTENT = "pg_dump --inserts | sed '/^.\\(un\\)\\{0,1\\}restrict /d'";

// The scripts run for real, on a real Postgres, in the image the `backup` service runs in (compose.yaml).
describe('Given the copies of the database that scripts/backup.sh keeps', () => {
  let testDatabase: TestDatabase;
  let database: string;
  let folder: string;

  beforeEach(async () => {
    testDatabase = await createTestDatabase();
    database = new URL(testDatabase.url).pathname.slice(1);
    folder = `/tmp/copies-${randomUUID()}`;
    runInPostgres('mkdir "${BACKUP_DIR}"', { database, folder });
  });

  afterEach(async () => {
    runInPostgres('rm -rf "${BACKUP_DIR}" && dropdb --if-exists --force "${PGDATABASE}_restored"', {
      database,
      folder,
    });
    await testDatabase.drop();
  });

  /**
   * @param script - what bash runs in Postgres's container.
   * @returns how it ended.
   */
  function run(script: string): ShellRun {
    return runInPostgres(script, { database, folder });
  }

  /**
   * @returns the copies there are, and whatever else is in their folders.
   */
  function files(): string[] {
    return run(LIST).output.split('\n').filter(Boolean);
  }

  /**
   * @returns the databases a copy may have left behind: the one it is tried in, the one it is restored into.
   */
  function otherDatabases(): string {
    return run(`psql -XAtc "select datname from pg_database where datname like '${database}\\_%' order by 1"`).output;
  }

  /** Saves a whole recipe in the database, through the api's own repository. */
  async function saveRecipe(): Promise<void> {
    const bound = deps();
    initDeps({ ...bound, database: testDatabase.database });
    await new RecipeRepository().insert(sampleRecipe());
    initDeps(bound);
  }

  describe('When a copy is taken, and restored into a new database', () => {
    it('Then the new database holds the same tables and the same rows', async () => {
      expect.assertions(4);
      await saveRecipe();

      const copy = run('bash /scripts/backup.sh daily');
      const restore = run('bash /scripts/restore.sh "daily/$(date +%F).dump" "${PGDATABASE}_restored"');
      const original = run(CONTENT).output;

      expect(copy.code, copy.output).toBe(0);
      expect(restore.code, restore.output).toBe(0);
      expect(original).toContain('Egg and pea soup');
      expect(run(`PGDATABASE="\${PGDATABASE}_restored"; ${CONTENT}`).output).toBe(original);
    });

    it('Then the restore shows the rows of each table, restored and live', async () => {
      expect.assertions(1);
      run('bash /scripts/backup.sh take before-the-recipe');
      await saveRecipe();

      const { output } = run('bash /scripts/restore.sh "${BACKUP_DIR}"/on-demand/*.dump "${PGDATABASE}_restored"');

      expect(output).toMatch(/^ {2}public\.recipes +0 +1$/m);
    });

    it('Then a database that exists is never restored over', () => {
      expect.assertions(3);
      run('bash /scripts/backup.sh daily');

      const live = run('bash /scripts/restore.sh "daily/$(date +%F).dump" "${PGDATABASE}"');

      expect(live.code).toBe(1);
      expect(live.output).toContain('already exists');
      expect(run('psql -XAtc "select count(*) from recipes"').output).toBe('0\n');
    });

    it('Then a copy that does not restore leaves no database behind', () => {
      expect.assertions(3);
      run('bash /scripts/backup.sh daily && truncate --size=-400 "${BACKUP_DIR}"/daily/*.dump');

      const { code } = run('bash /scripts/restore.sh "daily/$(date +%F).dump" "${PGDATABASE}_restored"');

      expect(code).not.toBe(0);
      expect(otherDatabases()).toBe('');
      expect(run('bash /scripts/restore.sh "daily/$(date +%F).dump" "a; name"').output).toContain('is not a name');
    });
  });

  describe('When today’s copy is due', () => {
    it('Then the first one goes in every folder, readable by its owner alone, and leaves nothing else behind', () => {
      expect.assertions(5);
      const today = run('date +%F').output.trim();

      const { code, output } = run('bash /scripts/backup.sh daily');

      expect(code, output).toBe(0);
      expect(files()).toEqual([`daily/${today}.dump`, `monthly/${today}.dump`, `weekly/${today}.dump`]);
      expect(run('stat --format=%a "${BACKUP_DIR}"/*/*.dump | sort --unique').output).toBe('600\n');
      expect(otherDatabases()).toBe('');
      expect(run('bash /scripts/backup.sh daily').output, 'a second copy on the same day').toBe('');
    });

    it('Then a dump cut short is not kept, and the older copies stay', () => {
      expect.assertions(4);
      run('mkdir "${BACKUP_DIR}/daily" && echo "an older copy" > "${BACKUP_DIR}/daily/2026-01-02.dump"');

      const { code } = run(`
        pg_dump() { command pg_dump "$@"; truncate --size=-400 "\${BACKUP_DIR}"/daily/*.partial; }
        export -f pg_dump
        BACKUP_KEEP_DAILY=1 bash /scripts/backup.sh daily`);

      expect(code).not.toBe(0);
      expect(files()).toEqual(['daily/2026-01-02.dump']);
      expect(otherDatabases()).toBe('');
      expect(run('bash /scripts/backup.sh daily').code, 'the next try').toBe(0);
    });
  });

  describe('When the database has no tables', () => {
    it('Then its copy is not kept: it would push out a good one', async () => {
      expect.assertions(3);
      const empty = await createTestDatabase({ migrated: false });
      const options = { database: new URL(empty.url).pathname.slice(1), folder };

      const { code, output } = runInPostgres('bash /scripts/backup.sh daily', options);
      await empty.drop();

      expect(code).toBe(1);
      expect(output).toContain('the copy has no tables');
      expect(files()).toEqual([]);
    });
  });

  describe('When the days go by', () => {
    it('Then after a hundred there are the last 7 days, the last 4 Sundays and the last 3 first days of the month', () => {
      expect.assertions(2);

      const { code, output } = run(`${STAND_INS}\nevery_day 2026-12-23 2027-04-01`);

      expect(code, output).toBe(0);
      expect(files()).toEqual([
        ...['26', '27', '28', '29', '30', '31'].map(day => `daily/2027-03-${day}.dump`),
        'daily/2027-04-01.dump',
        ...['02-01', '03-01', '04-01'].map(day => `monthly/2027-${day}.dump`),
        ...['07', '14', '21', '28'].map(day => `weekly/2027-03-${day}.dump`),
      ]);
    });

    it('Then a day the server was off on is made up for by the next copy', () => {
      expect.assertions(1);

      // Off on Sunday 27 December, and from 31 December to 1 January.
      run(
        `${STAND_INS}\nevery_day 2026-12-25 2026-12-26; every_day 2026-12-28 2026-12-30; every_day 2027-01-02 2027-01-03`,
      );

      expect(files().filter(file => !file.startsWith('daily/'))).toEqual([
        'monthly/2026-12-25.dump',
        'monthly/2027-01-02.dump',
        'weekly/2026-12-25.dump',
        'weekly/2026-12-28.dump',
        'weekly/2027-01-03.dump',
      ]);
    });

    it.each([
      ['before the hour, with yesterday’s copy', '2026-12-24 02:59', false],
      ['at the hour', '2026-12-24 03:00', true],
      ['before the hour, after a day without a copy', '2026-12-25 00:10', true],
    ])('Then %s, today’s copy is taken only if it is due', (_case, moment, taken) => {
      expect.assertions(1);

      run(`${STAND_INS}\nat '2026-12-23 03:00'; at '${moment}'`);

      expect(files().includes(`daily/${moment.slice(0, 10)}.dump`)).toBe(taken);
    });

    it('Then a file somebody else put there stays', () => {
      expect.assertions(1);
      run('mkdir "${BACKUP_DIR}/daily" && touch "${BACKUP_DIR}/daily/0-notes.txt" "${BACKUP_DIR}/daily/0-mine.dump"');

      run(`${STAND_INS}\nBACKUP_KEEP_DAILY=1 every_day 2026-12-23 2026-12-25`);

      expect(files().filter(file => file.startsWith('daily/'))).toEqual([
        'daily/0-mine.dump',
        'daily/0-notes.txt',
        'daily/2026-12-25.dump',
      ]);
    });
  });

  describe('When a copy is asked for, before a release or by hand', () => {
    it('Then it is kept apart from the daily ones, and only the last five stay', () => {
      expect.assertions(2);

      run(`${STAND_INS}
        for number in 1 2 3 4 5 6 7; do
          NOW="2026-12-23 10:00:0\${number}" bash /scripts/backup.sh take "release-\${number}" >/dev/null
        done`);

      expect(files()).toEqual(
        [3, 4, 5, 6, 7].map(number => `on-demand/2026-12-23_10000${number}_release-${number}.dump`),
      );
      expect(run('bash /scripts/backup.sh take ../../evil').code, 'a label that is a path').toBe(1);
    });

    it('Then one asked for while another is at work waits for its turn', () => {
      expect.assertions(2);

      const { code, output } = run(`
        bash /scripts/backup.sh take first & first=$!
        bash /scripts/backup.sh take second & second=$!
        wait "\${first}" && wait "\${second}"`);

      expect(code, output).toBe(0);
      expect(files()).toHaveLength(2);
    });
  });

  describe('When the service asks itself whether the copies are fresh', () => {
    it('Then only a daily copy of the last thirty hours will do', () => {
      expect.assertions(4);
      const check = 'bash /scripts/backup.sh check';

      expect(run(check).code, 'with no copy at all').toBe(1);
      run(`${STAND_INS}\nat '2026-12-23 03:00'`);
      expect(run(check).code, 'with a new one').toBe(0);
      run('touch --date="31 hours ago" "${BACKUP_DIR}"/daily/*.dump');
      run(`${STAND_INS}\nNOW='2026-12-24 12:00' bash /scripts/backup.sh take by-hand`);
      expect(run(check).code, 'with an old one, and one taken by hand').toBe(1);
      expect(run(check).output).toContain('There is no daily copy of the last 30 hours');
    });
  });

  describe('When the service runs', () => {
    it('Then it takes the copy that is due, and stops as soon as it is told to', () => {
      expect.assertions(3);

      const { code, output } = run('timeout --preserve-status --kill-after=5 4 bash /scripts/backup.sh serve');

      expect(code, output).toBe(0);
      expect(output).toMatch(/^[\d-]+ [\d:]+ Copying spec_\w+ into \/tmp\/copies-/);
      expect(files()).toHaveLength(3);
    });

    it('Then a copy that fails does not stop it: it says when it tries again', () => {
      expect.assertions(2);

      const { code, output } = run(`
        pg_dump() { return 1; }
        export -f pg_dump
        timeout --preserve-status --kill-after=5 4 bash /scripts/backup.sh serve`);

      expect(code, output).toBe(0);
      expect(output).toContain('The copy failed: trying again in five minutes');
    });

    it('Then a number of copies to keep that would keep none is refused', () => {
      expect.assertions(2);

      const { code, output } = run('BACKUP_KEEP_WEEKLY=0 bash /scripts/backup.sh daily');

      expect(code).toBe(1);
      expect(output).toContain('"0" is not a number of copies to keep');
    });
  });
});
