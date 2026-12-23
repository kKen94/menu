# Stands in for Postgres's tools and for the clock in the specs of scripts/backup.sh that only look at which copies it
# keeps: a hundred days go by in a moment. A spec puts these lines before its own, in bash; the functions are exported,
# so the script finds them in place of the programs.

# The time is NOW; a date worked out from another one is left to the real program.
date() {
  case "$*" in
    *--date=*) command date "$@" ;;
    *) command date --date="${NOW}" "$@" ;;
  esac
}
# A dump is a file with the name it was asked for.
pg_dump() {
  local argument
  for argument in "$@"; do
    [[ "${argument}" != --file=* ]] || echo 'a dump' >"${argument#--file=}"
  done
}
createdb() { :; }
dropdb() { :; }
pg_restore() { :; }
psql() { echo 'public.recipes 1'; }
export -f date pg_dump createdb dropdb pg_restore psql

# Runs the script the way the service does, at the given moment.
at() {
  NOW="$1" bash /scripts/backup.sh daily >/dev/null
}
# Runs it at three in the morning on each day, from the first to the last.
every_day() {
  local day="$1"
  while [[ ! "${day}" > "$2" ]]; do
    at "${day} 03:00"
    day="$(command date --date="${day} +1 day" +%F)"
  done
}
