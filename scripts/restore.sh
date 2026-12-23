#!/usr/bin/env bash
# Restores a copy of the database into a new database, next to the live one, which it never touches (ADR 0011). It runs
# in the `backup` service of compose.yaml:
#
#   docker compose exec backup bash /scripts/restore.sh <copy> <new-database>
#
# <copy> is a file under BACKUP_DIR (/backups), such as daily/2026-12-23.dump. The new database must not exist yet, and
# a restore that fails leaves nothing behind. At the end it prints the rows of each table, restored and live, side by
# side. README.md, "Going back to a copy", says how to put the new database in place of the live one.
#
# scripts/backup.sh restores every copy with this script before keeping it, so the way back is tried every night.
set -o errexit -o nounset -o pipefail

# Says why it stops, and stops.
fail() {
  printf 'restore: %s\n' "$1" >&2
  exit 1
}

if [[ $# -ne 2 ]]; then
  echo 'Usage: restore.sh <copy> <new-database>' >&2
  exit 2
fi
copy="$1"
target="$2"
live="${PGDATABASE:?The live database, whose rows are shown next to the restored ones}"
[[ "${copy}" == /* ]] || copy="${BACKUP_DIR:-/backups}/${copy}"
[[ -f "${copy}" ]] || fail "there is no copy ${copy}"
[[ "${target}" =~ ^[a-z_][a-z0-9_]*$ ]] || fail "\"${target}\" is not a name: it takes lower-case letters, digits and _"

# Prints each table of a database with the number of its rows, one per line.
rows_of() {
  psql --no-psqlrc --quiet --tuples-only --no-align --field-separator=' ' --dbname="$1" --command="
    select format('%I.%I', schemaname, tablename),
      (xpath('/row/count/text()', query_to_xml(
        format('select count(*) from %I.%I', schemaname, tablename), false, true, '')))[1]
    from pg_tables
    where schemaname not in ('pg_catalog', 'information_schema')
    order by 1"
}

# createdb stops when the database exists, so from here on it is this script's own, and a failure takes it away again.
createdb --template=template0 "${target}"
trap 'dropdb --if-exists --force "${target}"' EXIT
pg_restore --exit-on-error --single-transaction --no-owner --dbname="${target}" "${copy}"
restored="$(rows_of "${target}")"
[[ -n "${restored}" ]] || fail "the copy has no tables: it is the copy of an empty database"
current="$(rows_of "${live}")"
trap - EXIT

echo "Restored ${copy} into the database ${target}. Rows of each table, restored and live:"
LC_ALL=C join -a 1 -a 2 -e - -o 0,1.2,2.2 \
  <(LC_ALL=C sort <<<"${restored}") <(LC_ALL=C sort <<<"${current}") |
  awk '{ printf "  %-36s %8s %8s\n", $1, $2, $3 }'
