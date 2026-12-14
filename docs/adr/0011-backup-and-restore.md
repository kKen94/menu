# 0011. Backup and restore

- **Status:** accepted, 2026-12-14
- **Criteria:** D1

## Context

Criterion D1 asks for a daily backup and a restore tested at least once. The data is small: recipes, weekly plan and
outcomes, a few MB.

The most likely failure is not the disk but a wrong write, for example recipes damaged from chat, noticed a few days
later. Copies of different ages are needed, with no gaps in the last few days.

## Options

1. **A `backup` service in the compose file,** with the same Postgres image, which runs `pg_dump` every night into a
   mounted folder. The copy off the machine is left to the host's own backup.
2. **The host's scheduler,** which runs `pg_dump` inside the container. It works, but the configuration stays outside
   the repo and has to be redone on every machine.
3. **Copy the Postgres data folder.** With the database running, the copy is not consistent: ruled out.

How many copies to keep:

- **The last 14, one per night:** two weeks, and nothing older.
- **Three copies: yesterday's, the previous week's and the previous month's.** Every Monday, yesterday's copy and the
  week's copy are the same, made on Sunday night. A Saturday mistake noticed on Monday can only be recovered from the
  month's copy, which can be 30 days old.
- **The last 7 days, the last 4 Sundays and the last 3 first days of the month.** There is always a copy of each of the
  last 7 days, and you can go back three months.

## Decision

Option 1, with `pg_dump` in the custom format (`-Fc`) and a script that restores a dump into a new database. It keeps
the last 7 days, the last 4 Sundays and the last 3 first days of the month: about 14 files.

## Consequences

- Every night, one file with the date in its name. The Sunday copy and the first-of-the-month copy also go into folders
  of their own, and each folder keeps only its latest ones. The three numbers are compose variables.
- In CI, a test creates some data, dumps it, restores it into an empty database and compares: the mechanism is checked
  at every change. Another test runs the rotation over a hundred fake days and counts the files left.
- The real restore is tested once on the real data (D1), and again at every Postgres major version change.
- Where the off-machine copy ends up depends on the host, not on the repo.
