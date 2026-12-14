#!/usr/bin/env bash
# The smoke test (ADR 0010): a few requests to a running release, to see that the api, its database and the client's
# pages answer, each the way it should. The CI runs it on the image before publishing it, and a release runs it on the
# server, against the address the reverse proxy reaches the app at: the public address asks for the login first.
#
#   scripts/smoke-test.sh <base-url> [<expected-version>]
#
# For example `scripts/smoke-test.sh http://127.0.0.1:3000 "$(git rev-parse HEAD)"`. It needs bash 3.2 or later, the
# one macOS ships, and curl. It stops at the first check that fails, and says what came back.
set -o errexit -o nounset -o pipefail

if [[ $# -lt 1 || $# -gt 2 ]]; then
  echo 'Usage: scripts/smoke-test.sh <base-url> [<expected-version>]' >&2
  exit 2
fi
base="${1%/}"
expected_version="${2:-}"

# What the last request got back.
status=''
type=''
cache=''
nosniff=''
body=''

# Says which check passed.
pass() {
  printf 'ok    %s\n' "$1"
}

# Says which check failed and what the last request got back, then stops.
fail() {
  printf 'FAIL  %s\n      last answer: %s %s\n' "$1" "${status:-none}" "${type}" >&2
  exit 1
}

# Prints the value of a header, read from the response's headers on stdin; nothing when the header is missing.
header_value() {
  awk -v name="$1" '
    BEGIN { name = tolower(name) }
    {
      sub(/\r$/, "")
      colon = index($0, ":")
      if (colon > 0 && tolower(substr($0, 1, colon - 1)) == name) {
        value = substr($0, colon + 1)
        sub(/^[ \t]+/, "", value)
        print value
        exit
      }
    }'
}

# Prints the first piece of the text on stdin that matches a regular expression; nothing when none does.
first_match() {
  awk -v pattern="$1" 'match($0, pattern) { print substr($0, RSTART, RLENGTH); exit }'
}

# Sends a GET and keeps what came back. It does not follow redirects: a redirect is an answer to check, not to skip.
get() {
  local response headers
  status=''
  type=''
  response="$(curl --silent --show-error --max-time 10 --include "${base}$1")" || fail "GET $1 gets an answer"
  if [[ "${response}" == *$'\r\n\r\n'* ]]; then
    headers="${response%%$'\r\n\r\n'*}"
    body="${response#*$'\r\n\r\n'}"
  else
    headers="${response}"
    body=''
  fi
  status="$(awk 'NR == 1 { print $2; exit }' <<<"${headers}")"
  type="$(header_value content-type <<<"${headers}")"
  cache="$(header_value cache-control <<<"${headers}")"
  nosniff="$(header_value x-content-type-options <<<"${headers}")"
}

get /api/health
[[ "${status}" == 200 && "${type}" == application/json* ]] || fail 'GET /api/health answers 200, in JSON'
[[ "${body}" == *'"status":"ok"'* && "${body}" == *'"database":"ok"'* ]] ||
  fail 'GET /api/health says that the api and its database are ok'
if [[ -n "${expected_version}" ]]; then
  [[ "${body}" == *"\"version\":\"${expected_version}\""* ]] || fail "GET /api/health answers version ${expected_version}"
fi
pass "GET /api/health: the api and its database are ok${expected_version:+, version ${expected_version}}"

get /
[[ "${status}" == 200 && "${type}" == text/html* && "${body}" == *'<menu-root'* ]] || fail "GET / answers the app's page"
[[ "${cache}" == no-cache && "${nosniff}" == nosniff ]] || fail 'GET / is asked for again each time, with nosniff'
page="${body}"
pass "GET /: the app's page, asked for again each time"

get /recipes/smoke-test
[[ "${status}" == 200 && "${body}" == "${page}" ]] || fail 'GET /recipes/smoke-test, a deep link, answers the same page'
pass 'GET /recipes/smoke-test: a deep link gets the page, for the Angular router'

# The files the build names after their content are kept for a year: the script, a lazy chunk, the styles, a font.
script="$(first_match 'main-[A-Za-z0-9_-]+[.]js' <<<"${page}")"
[[ -n "${script}" ]] || fail 'the page names its script, main-<hash>.js'
get "/${script}"
[[ "${status}" == 200 && "${type}" == text/javascript* && "${cache}" == *immutable* ]] ||
  fail "GET /${script} answers the script, kept for a year"
pass "GET /${script}: the script, kept for a year"

chunk="$(first_match 'chunk-[A-Za-z0-9_-]+[.]js' <<<"${body}")"
[[ -n "${chunk}" ]] || fail 'the script names a page loaded later, chunk-<hash>.js'
get "/${chunk}"
[[ "${status}" == 200 && "${type}" == text/javascript* && "${cache}" == *immutable* ]] ||
  fail "GET /${chunk} answers a page loaded later, kept for a year"
pass "GET /${chunk}: a page loaded later, kept for a year"

styles="$(first_match 'styles-[A-Za-z0-9_-]+[.]css' <<<"${page}")"
[[ -n "${styles}" ]] || fail 'the page names its styles, styles-<hash>.css'
get "/${styles}"
[[ "${status}" == 200 && "${type}" == text/css* && "${cache}" == *immutable* ]] ||
  fail "GET /${styles} answers the styles, kept for a year"
pass "GET /${styles}: the styles, kept for a year"

font="$(first_match 'media/[A-Za-z0-9_-]+[.]woff2' <<<"${body}")"
[[ -n "${font}" ]] || fail 'the styles name a font, media/<name>-<hash>.woff2'
get "/${font}"
[[ "${status}" == 200 && "${type}" == font/woff2 && "${cache}" == *immutable* ]] ||
  fail "GET /${font} answers a font, kept for a year"
pass "GET /${font}: a font, kept for a year"

get /ngsw.json
[[ "${status}" == 200 && "${type}" == application/json* && "${cache}" == no-cache ]] ||
  fail "GET /ngsw.json answers the service worker's manifest, asked for again each time"
pass "GET /ngsw.json: the service worker's manifest, asked for again each time"

get /manifest.webmanifest
[[ "${status}" == 200 && "${type}" == application/manifest+json* ]] ||
  fail 'GET /manifest.webmanifest answers the manifest that makes the app installable'
pass 'GET /manifest.webmanifest: the manifest that makes the app installable'

get /api/smoke-test-missing
[[ "${status}" == 404 && "${type}" == application/json* && "${body}" == *'"code":404'* && "${cache}" == no-store ]] ||
  fail "GET /api/smoke-test-missing answers the api's 404, in JSON, which no cache keeps"
pass "GET /api/smoke-test-missing: the api's 404, in JSON, which no cache keeps"

get /smoke-test-missing.js
[[ "${status}" == 404 && "${type}" != text/html* && "${cache}" == no-store ]] ||
  fail 'GET /smoke-test-missing.js answers 404, never the page, which no cache keeps'
pass 'GET /smoke-test-missing.js: 404, never the page, which no cache keeps'

get /mcp
[[ "${type}" != text/html* ]] || fail 'GET /mcp never answers the page'
pass 'GET /mcp: never the page'

echo "The smoke test passed on ${base}."
