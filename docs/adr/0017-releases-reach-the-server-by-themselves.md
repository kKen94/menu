# 0017. Releases reach the server by themselves

- **Status:** accepted, 2026-12-23; supersedes the manual release of [0010](0010-docker-compose-and-release.md)
- **Criteria:** D1
- **Constraints:** self-hosted, zero cost, light at rest, a public repo

## Context

The CI builds, checks and publishes an image for every commit on `main` ([0010](0010-docker-compose-and-release.md)).
Until now a person then changed the digest in `.env`, started the new release and ran the smoke test. It is the same
handful of steps every time, so it can be automatic, provided that it is at least as careful as the person was.

Two things make it delicate. The api applies the migrations when it starts, so going back to the image before does not
bring the data back. And the repo is public: anybody can open a pull request.

## Options

1. **The server pulls.** Its scheduler runs a script every few minutes, which asks GitHub for the newest commit of
   `main` and installs its image. Nothing outside the server holds a key to it, and no port is opened. A release takes a
   few minutes longer to arrive.
2. **The CI pushes,** over SSH or through a webhook. The release is immediate, but a key to the server lives in GitHub,
   and the server has to listen to the outside.
3. **A CI runner on the server.** No key and no open port, but in a public repo the code of a pull request could reach a
   runner that can reach Docker.
4. **A ready-made container that updates the others,** such as Watchtower. It works by tag, holds Docker's socket, and
   neither copies the database before a release nor goes back when the new one does not start.
5. **By hand, as before.** Nothing to build, and every push waits for a person.

## Decision

Option 1, with `scripts/update.sh`:

- **only the image is automatic.** `compose.yaml` and the server's scripts say what runs on the server and with which
  rights: when a commit changes one of them, the script stops, names it, and a person installs it;
- **a copy of the database comes first** ([0011](0011-backup-and-restore.md)): no copy, no release;
- **the release is judged by what answers.** The app must say, from inside its container, that it is the new commit and
  that its database is there. Otherwise the previous image comes back, and that commit is not tried again;
- **the data is never put back by itself.** When a migration came in between and the previous image does not work on the
  new tables, the script says that the app is down, and a person restores the copy;
- **every run says how it went** to a push monitor: a fault turns it red, and so does a run that never happens.

## Consequences

- A push on `main` that passes the CI is in production within a quarter of an hour: `main` is always ready to go out.
  The way back is a new commit, `git revert`. How it reaches an app that is already open is in
  [0023](0023-an-open-app-moves-to-the-new-release.md).
- Whoever can write on `main` decides what runs in the app's container: the GitHub account needs two-step verification.
  The container has no privileges, so what it could reach is the app's own data and the network.
- The script runs with Docker at hand, which is as good as root: it refuses to work when somebody else can change the
  files it runs.
- The script needs bash 3.2 or later, curl and docker compose, and no address of the server is in the repo: what depends
  on the machine is in its `.env`, in `compose.override.yaml` and in its scheduler.
- Checked by `api/__tests__/scripts/update.spec.ts`, which runs the script with stand-ins for docker and curl through
  every way a run can end: waiting, a release that does not start, a run killed half way.
