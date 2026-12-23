#!/usr/bin/env bash
# Keeps a server on the newest release (ADR 0017). The server's scheduler runs it every few minutes, as a user that can
# reach Docker, and it works in the folder above its own, the one with compose.yaml. It needs bash, curl and docker
# compose. README.md, "Release", says how to set it up.
#
# Each run asks GitHub for the newest commit of `main`, and then:
#
# - when the server already runs that commit, there is nothing to do;
# - when its image is not published yet, because the CI is still running or has failed, it waits for a later run;
# - when compose.yaml or one of the server's scripts changed with it, it stops and names them: they say what runs on
#   the server and with which rights, so only a person installs them;
# - otherwise it takes a copy of the database, starts the new release and asks the app for its version. When the answer
#   is not the new commit, it puts the previous release back, and does not try that commit again.
#
# With MENU_HEARTBEAT_URL in .env, the address of a push monitor of Uptime Kuma, every run says how it went: `up`, or
# `down` with the reason. A run that never happens is noticed there too, because its call is missing.
#
# What it remembers is in update-state: `current`, touched each time the server is on the newest commit; `previous`,
# the release to go back to, only while a new one is starting; `failed`, the commit that did not start (delete it to
# try that commit again); `update.log`, one line for everything it did.
set -o errexit -o nounset -o pipefail
umask 077
# Schedulers start with a short PATH, which can miss the folder docker is in.
PATH="${PATH}:/usr/local/bin"
export PATH
cd "$(dirname "${BASH_SOURCE[0]}")/.."

state=update-state
log="${state}/update.log"
# What a person installs, compared with the new commit before every release.
server_files=(compose.yaml scripts/backup.sh scripts/restore.sh scripts/update.sh)
# A release, as MENU_IMAGE in .env names it: the image, the commit it is tagged with, its digest.
release_pattern='^(ghcr[.]io/([a-z0-9._-]+/[a-z0-9._-]+)):([0-9a-f]{40})@sha256:[0-9a-f]{64}$'
# Whether this run has said how it went.
reported=no

# Prints the value of a variable of .env; nothing when it is not there.
setting() {
  sed -n "s/^$1=//p" .env | tail -n 1
}

# Prints the commit of a release, or its first seven digits, the way git shows it.
commit_of() {
  local commit="${1#*:}"
  printf '%s\n' "${commit%%@*}"
}
short() {
  commit_of "$1" | cut -c1-7
}

# Writes a line in the log, unless the last one says the same.
note() {
  local last=''
  [[ ! -f "${log}" ]] || last="$(tail -n 1 "${log}")"
  [[ "${last#* * }" == "$1" ]] || printf '%s %s\n' "$(date '+%F %T')" "$1" >>"${log}"
}

# Tells the monitor how the run went. The address holds the monitor's token, so curl reads it from its standard input,
# never from its arguments, which every user of the machine can see.
report() {
  local status="$1" message="$2" url
  reported=yes
  printf '%s\n' "${message}"
  url="$(setting MENU_HEARTBEAT_URL)"
  [[ -n "${url}" ]] || return 0
  # Kuma shows the address with an example after it, ?status=up&msg=OK&ping=: only the part before is the address.
  printf 'url = "%s"\n' "${url%%\?*}" |
    curl --silent --show-error --fail --max-time 20 --retry 2 --output /dev/null --config - --get \
      --data-urlencode "status=${status}" --data-urlencode "msg=${message}" ||
    echo 'The monitor did not take the report.' >&2
}

# Ends a run with something for a person to look at.
finish_down() {
  note "$1"
  report down "$1"
  exit 1
}

# Ends a run in which nothing went wrong, unless the copies of the database have stopped: whoever reads `up` can count
# on both.
finish_up() {
  local container health=missing
  container="$(docker compose ps --quiet backup)"
  [[ -z "${container}" ]] || health="$(docker inspect --format '{{.State.Health.Status}}' "${container}")"
  case "${health}" in
    healthy | starting) ;;
    missing) finish_down 'No copies of the database are being taken: the backup service is not running' ;;
    *) finish_down 'The newest copy of the database is too old: docker compose logs backup says why' ;;
  esac
  report up "$1"
  exit 0
}

# Ends a run that has to wait for something that is not on this server. That is no fault, unless it lasts for a day.
finish_waiting() {
  [[ -z "$(find "${state}/current" -mmin +1440)" ]] || finish_down "$1. It has been so for more than a day"
  finish_up "$1"
}

# Runs at the end, whichever way the run ends: frees the lock, and tells the monitor when nothing else has.
on_exit() {
  local code=$?
  rm -f "${state}/lock" "${state}/error"
  [[ "${reported}" == yes ]] || report down "The update stopped where it should not have, with exit code ${code}"
}

# Lets one run work at a time. A lock older than two hours, or whose process is gone, belongs to a run that was killed.
take_lock() {
  local owner
  if ! (set -o noclobber && echo "$$" >"${state}/lock") 2>/dev/null; then
    # The other run may have ended in the meantime, and taken its lock away.
    owner="$(cat "${state}/lock" 2>/dev/null || true)"
    if kill -0 "${owner:-none}" 2>/dev/null && [[ -z "$(find "${state}/lock" -mmin +120)" ]]; then
      echo "Another run, process ${owner}, is still at work."
      exit 0
    fi
    echo "$$" >"${state}/lock"
  fi
  trap on_exit EXIT
}

# Stops when somebody else could change what this script runs: with Docker at hand, that would be as good as being the
# user that runs it.
check_owner() {
  local file
  for file in . .env compose.yaml compose.override.yaml scripts "${server_files[@]}"; do
    [[ -e "${file}" ]] || continue
    if [[ ! -O "${file}" || -n "$(find "${file}" -prune \( -perm -020 -o -perm -002 \))" ]]; then
      finish_down "Somebody other than $(id -un) can change ${file}: nothing was done"
    fi
  done
}

# Writes the release to run in .env, all of the file or nothing.
set_release() {
  sed "s|^MENU_IMAGE=.*|MENU_IMAGE=$1|" .env >.env.new && mv .env.new .env
}

# Starts the release .env names, and succeeds once the app is healthy. The database and the copies are left as they are.
start() {
  docker compose up --detach --wait --wait-timeout 240 app </dev/null
}

# Succeeds when the app answers, from inside its container, that it is the given commit and that its database is there.
answers() {
  local health
  health="$(docker compose exec -T app node --eval '
    fetch(`http://127.0.0.1:${process.env.PORT}/api/health`, { signal: AbortSignal.timeout(10_000) })
      .then(async response => console.log(await response.text()))
      .catch(() => process.exit(1))' </dev/null)" || return 1
  [[ "${health}" == *"\"version\":\"$1\""* && "${health}" == *'"database":"ok"'* ]]
}

# Deletes this app's images, but the one that runs and the one before it, which is the way back. One that cannot be
# deleted stays: it only takes some room.
remove_old_images() {
  local kept image
  kept="$(docker image inspect --format '{{.Id}}' "$1" "$2")" || return 0
  for image in $(docker image ls --no-trunc --quiet "${1%%:*}" | sort -u); do
    [[ "${kept}" == *"${image}"* ]] || docker image rm "${image}" >/dev/null 2>&1 || true
  done
}

# Ends a run after a release that did not start, and every later one until there is a newer commit.
finish_failed() {
  finish_down "Release $(short "$1") did not start. $(short "$2") is back, until there is a newer commit"
}

# Finishes a release: starts what .env names and, when it does not answer, goes back to `previous`. A run that was
# killed half way leaves `previous` behind, so the next one comes here first.
finish_release() {
  local next previous
  next="$(setting MENU_IMAGE)"
  previous="$(cat "${state}/previous")"
  if [[ "${next}" == "${previous}" ]]; then
    # Killed before .env changed, or after it was put back. Whether the app answers is looked at right after.
    start || true
    rm "${state}/previous"
    return 0
  fi

  if start && answers "$(commit_of "${next}")"; then
    rm -f "${state}/previous" "${state}/failed"
    touch "${state}/current"
    note "Released $(short "${next}"), after $(short "${previous}")"
    remove_old_images "${next}" "${previous}"
    finish_up "Released $(short "${next}")"
  fi

  # The log is only there to help: going back does not wait for it.
  docker compose logs --no-color --tail 30 app >>"${log}" 2>&1 || true
  commit_of "${next}" >"${state}/failed"
  set_release "${previous}"
  if start && answers "$(commit_of "${previous}")"; then
    rm "${state}/previous"
    finish_failed "${next}" "${previous}"
  fi
  rm "${state}/previous"
  finish_down "The app is down: release $(short "${next}") did not start, and $(short "${previous}") does not either"
}

mkdir -p "${state}"
take_lock
check_owner
# The first run has never seen the server on the newest commit: its day of patience starts now.
[[ -f "${state}/current" ]] || touch "${state}/current"
[[ ! -f "${state}/previous" ]] || finish_release

running="$(setting MENU_IMAGE)"
[[ "${running}" =~ ${release_pattern} ]] ||
  finish_down 'MENU_IMAGE in .env is not a release, ghcr.io/<owner>/<name>:<commit>@sha256:<digest>'
image="${BASH_REMATCH[1]}"
repository="${BASH_REMATCH[2]}"

newest="$(curl --silent --show-error --fail --max-time 30 --header 'Accept: application/vnd.github.sha' \
  "https://api.github.com/repos/${repository}/commits/main")" && [[ "${newest}" =~ ^[0-9a-f]{40}$ ]] ||
  finish_waiting 'GitHub does not say which commit is the newest'

if [[ "${newest}" == "$(commit_of "${running}")" ]]; then
  answers "${newest}" || finish_down "The app does not answer as release ${newest:0:7}, the one in .env"
  touch "${state}/current"
  finish_up "On the newest release, ${newest:0:7}"
fi
if [[ -f "${state}/failed" && "$(cat "${state}/failed")" == "${newest}" ]]; then
  finish_failed "${image}:${newest}" "${running}"
fi

docker pull --quiet "${image}:${newest}" </dev/null >/dev/null 2>"${state}/error" ||
  finish_waiting "There is no image for ${newest:0:7} yet: $(tail -n 1 "${state}/error" | cut -c1-120)"
digest="$(docker image inspect --format '{{range .RepoDigests}}{{println .}}{{end}}' "${image}:${newest}" |
  sed -n "s|^${image}@||p" | head -n 1)"
next="${image}:${newest}@${digest}"
[[ "${next}" =~ ${release_pattern} ]] || finish_down "The image of ${newest:0:7} has no digest to pin it with"

changed=''
for file in "${server_files[@]}"; do
  theirs="$(curl --silent --show-error --fail --location --max-time 30 \
    "https://raw.githubusercontent.com/${repository}/${newest}/${file}")" ||
    finish_waiting "GitHub does not give ${file} of ${newest:0:7}"
  [[ "${theirs}" == "$(cat "${file}")" ]] || changed="${changed} ${file}"
done
[[ -z "${changed}" ]] || finish_down "Release ${newest:0:7} waits for a person, to install:${changed}"

docker compose exec -T backup bash /scripts/backup.sh take "before-${newest:0:7}" </dev/null ||
  finish_down "Release ${newest:0:7} waits: the copy of the database before it failed"

printf '%s\n' "${running}" >"${state}/previous"
set_release "${next}"
finish_release
