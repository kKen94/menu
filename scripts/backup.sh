#!/usr/bin/env bash
# The copies of the database (ADR 0011). The `backup` service of compose.yaml runs this script in the image Postgres
# runs in, so pg_dump always has the server's version.
#
#   backup.sh serve           the service: today's copy when it is due, for as long as it runs
#   backup.sh daily           today's copy, when it is due: from BACKUP_HOUR on, or at once if a day was missed
#   backup.sh take <label>    one more copy now, with the label in its name, for example before a release
#   backup.sh check           succeeds while the newest daily copy is fresh: the service's healthcheck
#
# A copy counts only once scripts/restore.sh has restored it into an empty database, which is dropped right after: a
# file that does not restore never gets a copy's name, and never pushes out an older copy. Under BACKUP_DIR (/backups):
#
#   daily/2026-12-23.dump                       the last 7 days (BACKUP_KEEP_DAILY)
#   weekly/2026-12-20.dump                      the last 4 Sundays (BACKUP_KEEP_WEEKLY)
#   monthly/2026-12-01.dump                     the last 3 first days of the month (BACKUP_KEEP_MONTHLY)
#   on-demand/2026-12-23_153000_<label>.dump    the last 5 taken with `take` (BACKUP_KEEP_ON_DEMAND)
#
# When the server was off on a Sunday or on the first of the month, the next copy stands in for it. PGHOST, PGUSER,
# PGPASSWORD and PGDATABASE say which database it copies, and TZ in which time zone a day begins.
set -o errexit -o nounset -o pipefail
shopt -s nullglob
# Only the user that takes the copies reads them.
umask 077

folder="${BACKUP_DIR:-/backups}"
hour="${BACKUP_HOUR:-3}"
max_age_hours="${BACKUP_MAX_AGE_HOURS:-30}"
keep_daily="${BACKUP_KEEP_DAILY:-7}"
keep_weekly="${BACKUP_KEEP_WEEKLY:-4}"
keep_monthly="${BACKUP_KEEP_MONTHLY:-3}"
keep_on_demand="${BACKUP_KEEP_ON_DEMAND:-5}"

# The database each copy is restored into, to try it: it exists only for that moment.
scratch="${PGDATABASE:?The database to copy}_restore_check"
# The file a copy is written to until it has been restored once.
partial=''

# Writes a line in the service's log.
log() {
  printf '%s %s\n' "$(date '+%F %T')" "$1"
}

# Says why it stops, and stops.
fail() {
  log "$1" >&2
  exit 1
}

# Lists the copies in one of the folders into `copies`, the oldest first. Any other file there is somebody else's.
list_copies() {
  copies=("${folder}/$1/"[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]*.dump)
}

# Prints the day of the newest copy in one of the folders; nothing when there is none.
newest_day() {
  list_copies "$1"
  ((${#copies[@]} == 0)) || basename "${copies[-1]}" .dump
}

# Deletes the oldest copies in one of the folders, down to the number to keep.
prune() {
  local keep="$2"
  list_copies "$1"
  while ((${#copies[@]} > keep)); do
    rm -- "${copies[0]}"
    copies=("${copies[@]:1}")
  done
}

# Deletes the database a copy was tried in; it says nothing when there is none.
drop_scratch() {
  PGOPTIONS='--client-min-messages=warning' dropdb --if-exists --force "${scratch}"
}

# Removes what a copy leaves behind when it stops half way.
clean_up() {
  [[ -z "${partial}" ]] || rm -f -- "${partial}"
  drop_scratch
}

# Takes a copy: dumps the database, tries the dump by restoring it, and only then gives it its name. One at a time.
take_copy() {
  local name="$1"
  mkdir -p "${folder}/${name%/*}"
  exec 9>"${TMPDIR:-/tmp}/backup-${PGDATABASE}.lock"
  flock --timeout 600 9 || fail 'Another copy has been at work for ten minutes'
  # What a copy left behind if the whole service was stopped half way.
  rm -f -- "${folder}"/*/*.partial
  drop_scratch

  partial="${folder}/${name}.partial"
  trap clean_up EXIT
  pg_dump --format=custom --file="${partial}"
  bash "$(dirname "${BASH_SOURCE[0]}")/restore.sh" "${partial}" "${scratch}"
  drop_scratch
  sync "${partial}"
  mv -- "${partial}" "${folder}/${name}.dump"
  trap - EXIT
  exec 9>&-
  log "Kept ${name}.dump, $(stat --format=%s "${folder}/${name}.dump") bytes"
}

# Keeps today's copy in a second folder too, unless that folder already has one of the given day or later.
keep_since() {
  local second="$1" since="$2" today="$3"
  if [[ "$(newest_day "${second}")" < "${since}" ]]; then
    mkdir -p "${folder}/${second}"
    cp -- "${folder}/daily/${today}.dump" "${folder}/${second}/${today}.partial"
    sync "${folder}/${second}/${today}.partial"
    mv -- "${folder}/${second}/${today}.partial" "${folder}/${second}/${today}.dump"
    log "Kept ${second}/${today}.dump"
  fi
}

# Takes today's copy when it is due, and deletes the copies nobody needs any more.
daily() {
  local today yesterday sunday
  today="$(date +%F)"
  yesterday="$(date --date="${today} -1 day" +%F)"
  sunday="$(date --date="${today} -$(date --date="${today}" +%w) days" +%F)"
  if [[ -e "${folder}/daily/${today}.dump" ]]; then return; fi
  if (($(date +%-H) < hour)) && [[ ! "$(newest_day daily)" < "${yesterday}" ]]; then return; fi

  take_copy "daily/${today}"
  keep_since weekly "${sunday}" "${today}"
  keep_since monthly "${today%-*}-01" "${today}"
  prune daily "${keep_daily}"
  prune weekly "${keep_weekly}"
  prune monthly "${keep_monthly}"
}

# Runs for as long as the service does. Whether a copy is due is read from the folder every time, so a restart loses
# nothing, and a copy that fails is tried again five minutes later.
serve() {
  local pause=''
  # It takes its pause along when it stops. Left behind in Postgres's own container, as in the specs, the pause would
  # become a child of Postgres, which takes the death of any child for a crash and restarts.
  trap '[[ -z "${pause}" ]] || kill "${pause}" 2>/dev/null || true; wait; exit 0' TERM INT
  log "Copying ${PGDATABASE} into ${folder} every day, from ${hour}:00 on"
  while true; do
    bash "${BASH_SOURCE[0]}" daily || log 'The copy failed: trying again in five minutes'
    sleep 300 &
    pause=$!
    wait "${pause}"
  done
}

# Succeeds while the newest daily copy is fresh. The hours it allows leave a night's copy time to be tried again until
# morning.
check() {
  local fresh
  # Before the first copy the folder is not there: find fails, and there is no fresh copy.
  fresh="$(find "${folder}/daily" -name '*.dump' -mmin "-$((max_age_hours * 60))" -print -quit 2>/dev/null)" || true
  [[ -n "${fresh}" ]] || fail "There is no daily copy of the last ${max_age_hours} hours"
}

for number in "${keep_daily}" "${keep_weekly}" "${keep_monthly}" "${keep_on_demand}"; do
  [[ "${number}" =~ ^[1-9][0-9]*$ ]] || fail "\"${number}\" is not a number of copies to keep: it takes 1 or more"
done

case "$#:${1:-}" in
  1:serve) serve ;;
  1:daily) daily ;;
  1:check) check ;;
  2:take)
    [[ "$2" =~ ^[a-z0-9-]+$ ]] || fail "\"$2\" is not a label: it takes lower-case letters, digits and -"
    take_copy "on-demand/$(date +%F_%H%M%S)_$2"
    prune on-demand "${keep_on_demand}"
    ;;
  *)
    echo 'Usage: backup.sh serve | daily | take <label> | check' >&2
    exit 2
    ;;
esac
