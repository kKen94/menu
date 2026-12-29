# menu

A recipe book and weekly meal planner. Recipes are kept as structured data (ingredients with their quantities, steps
with the burner level, what to watch for and how long), so the app can filter them, search them by meaning, plan the
week and build the shopping list. An MCP server inside the api lets an assistant write recipes and plans directly.

What there is so far: the recipe book, how each recipe turned out, the weekly plan and the shopping list. The api keeps
them in its database, its MCP server lets an assistant read and write them from chat, and the app installs on the phone:

- it opens on today's lunch and dinner, and says what comes next;
- the week shows every meal, to change, to move or to swap with another, and counts the proteins beside the ones the
  guidelines suggest;
- the recipes have a search and filters, and each one has its quantities for the servings chosen, the proteins it gives
  and its steps to tick off;
- a press on the time of a step starts a timer, which rings in the app, and with a notification when the phone is
  locked; to see the time left on the locked phone too, there are [the iPhone's own timer](docs/iphone-timer.md) and
  [Home Assistant](docs/home-assistant.md);
- once a dish is made, one press says how it turned out, with a few words for the next time: the recipe keeps them all;
- the ingredients of a recipe, or of the week, go in the shopping list with one button, and in the shop the list can be
  ticked without a network too.

Every change passes the checks of the CI, which also builds and publishes the production image, in which the api serves
the client too. Where it is going:

- [docs/idea-criteria-constraints.md](docs/idea-criteria-constraints.md): the idea, the acceptance criteria, the
  constraints;
- [docs/architecture.md](docs/architecture.md): the modules, who may import whom, the folders;
- [docs/adr](docs/adr/README.md): the decisions, one page each, with the reasons;
- [docs/iphone-timer.md](docs/iphone-timer.md): how to have the timers in the iPhone's own timer;
- [docs/home-assistant.md](docs/home-assistant.md): how to connect Home Assistant, for whoever has it.

## Workspaces

| Folder    | What it is                                                                  | README                               |
| --------- | --------------------------------------------------------------------------- | ------------------------------------ |
| `dto/`    | the classes the api and the client exchange, validated with class-validator | [dto/README.md](dto/README.md)       |
| `api/`    | the HTTP api and the MCP server, on Koa and routing-controllers             | [api/README.md](api/README.md)       |
| `client/` | the web app, on Angular and Tailwind, installable on the phone              | [client/README.md](client/README.md) |

The integration tests come next, in their own workspace.

## Quick start

You need Node 26.15.0, which [.nvmrc](.nvmrc) names, npm 11, and Docker: the development database and the database tests
run in it.

```bash
nvm use
```

```bash
npm ci
```

```bash
npm run verify
```

```bash
npm run db:dev
```

```bash
npm run dev -w api
```

```bash
npm start -w client
```

The last three start the development database, the api on port 3000 with the values in [api/.env.local](api/.env.local),
where `GET /api/health` answers `{"status":"ok","version":"dev","database":"ok"}`, and the app on http://localhost:4200,
which passes `/api` to the api.

## Commands

All of them run from the root.

| Command                           | What it does                                                                                                                              |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run verify`                  | every check, in this order: dto build, type check, lint, format check, secret scan, cycles, unused code, tests, build                     |
| `npm run build`                   | builds dto, then the api into `api/dist` and the client into `client/dist`                                                                |
| `npm run typecheck`               | type-checks the api and the client, with their tests and their configuration                                                              |
| `npm run lint`                    | ESLint on dto, the api and the client, with the rules in [eslint.base.js](eslint.base.js), and Stylelint on the client's CSS: no warning  |
| `npm run lint:fix`                | corrects what ESLint and Stylelint can correct by themselves, then formats                                                                |
| `npm run format` / `format:check` | Prettier on every file it knows, the Tailwind classes of the templates in order too: writes, or only checks                               |
| `npm run secrets`                 | secretlint on every file, so a token or a key never reaches a commit                                                                      |
| `npm run check:circular`          | madge: no import cycle in `api/src` and `client/src`                                                                                      |
| `npm run knip`                    | Knip: no file, export or dependency that nothing uses                                                                                     |
| `npm test` / `npm run test:arch`  | the api and client tests with coverage, the database ones on Postgres in Docker / the architecture specs only                             |
| `npm run db:dev` / `db:dev:stop`  | starts / stops the development database of [compose.dev.yaml](compose.dev.yaml), keeping its data                                         |
| `npm run test:links`              | the links of every Markdown file: the files and headings they point to exist, in git                                                      |
| `npm run contract:approve`        | rewrites [api/openapi.json](api/openapi.json), the approved contract, from the routes: run it after reading the difference the tests show |

## Git hooks

`npm ci` installs them, through husky. Before a commit, Prettier rewrites the staged files that are out of place, and
its changes go into the commit. Then the hook checks them: secretlint, ESLint on the TypeScript of the workspaces and on
the client's templates, and Stylelint on the client's CSS; when a Markdown file is staged, it checks the links of every
Markdown file. These checks change nothing: fix the file and stage it again. The commit message must be a conventional
commit, `type(scope): Subject` (commitlint), for example `feat(api): Add the recipes route`.

## Release

The CI ([.github/workflows/ci.yaml](.github/workflows/ci.yaml)) runs `npm run verify` on every push and pull request.
For every commit on `main` it then builds the production image ([Dockerfile](Dockerfile)), starts it with
[compose.yaml](compose.yaml), runs the smoke test on it, restores a copy of its database and, only if all of that
passes, publishes it to the GitHub Container Registry as `ghcr.io/kken94/menu:<commit>`, for amd64 and arm64
([ADR 0010](docs/adr/0010-docker-compose-and-release.md)). The server then installs it by itself, within a quarter of an
hour of the push ([ADR 0017](docs/adr/0017-releases-reach-the-server-by-themselves.md)), and an app that is open moves
to it by itself too ([ADR 0023](docs/adr/0023-an-open-app-moves-to-the-new-release.md)).

### The first time

In a folder of the server that only one user can change, the one that will run the updates: whoever writes there can do
what Docker can.

1. The server's files, from the commit to release. Everybody can read them, because the `backup` service runs as a user
   of its own:

   ```bash
   for file in compose.yaml scripts/backup.sh scripts/restore.sh scripts/update.sh; do
     curl --fail --location --create-dirs --output "$file" "https://raw.githubusercontent.com/kKen94/menu/<commit>/$file"
   done
   chmod 755 scripts && chmod 644 compose.yaml scripts/*.sh
   ```

2. `.env`, which only its owner reads (`chmod 600 .env`), with `MENU_IMAGE`, the line in the summary of the CI's run,
   and `MENU_DB_PASSWORD`, from `openssl rand -hex 32`: Postgres takes the password the first time it starts, and keeps
   it. `MENU_HEARTBEAT_URL` is optional: the address of a push monitor of
   [Uptime Kuma](https://github.com/louislam/uptime-kuma), which hears from every update and raises the alarm when one
   fails or none comes.
3. `mcp-token`, the token Claude sends to the MCP server, which only the image's user (uid 1000) reads:
   `(umask 077 && openssl rand -hex 32 > mcp-token) && sudo chown 1000:1000 mcp-token`.
4. `backups`, the folder of the copies of the database, which only the user that takes them (uid 999) reads and writes:
   `mkdir -m 700 backups && sudo chown 999:999 backups`. The copy off the machine is left to the server's own backup.
5. `compose.override.yaml`, what depends on the machine: how the reverse proxy reaches `app`, for example a port.
6. `docker compose up --detach --wait`, which returns once the app and its database are healthy and the first copy has
   been taken, and restored to try it.
7. From a clone of the repo, `SMOKE_MCP_TOKEN="$(sudo cat <folder>/mcp-token)"`
   [scripts/smoke-test.sh](scripts/smoke-test.sh) `<address> <commit>`, where `<folder>` is the server's folder of the
   steps above, against the address the reverse proxy reaches the app at: the public address asks for the login first,
   everywhere but on `/mcp`. A token that could not be read leaves the variable empty, and the smoke test stops there.
8. In the server's scheduler, `bash <folder>/scripts/update.sh` every 5 minutes, as the user of the folder. The push
   monitor waits 40 minutes, with no retries: longer than any release takes.

### Every release after it

[scripts/update.sh](scripts/update.sh) asks GitHub for the newest commit of `main`. When its image is there, it takes a
copy of the database, starts the new release and asks the app for its version; when the answer is not the new commit, it
puts the previous release back, and leaves that commit alone. What it did is in `update-state/update.log`.

- **"Release … waits for a person, to install: …":** the commit changed `compose.yaml` or a script of the server, which
  say what runs there and with which rights. Read the difference, repeat step 1 for that commit, then
  `docker compose up --detach --wait`: the next run finds the files equal, and releases the image.
- **"Release … did not start. … is back":** the app's last lines are in `update-state/update.log`. The next commit is
  tried as usual; to try the same one again, delete `update-state/failed`.
- **To go back to older code,** revert the commit on `main`. An api that is older than the database's tables does not
  know the newer ones: when a migration came in between, write the one that undoes it.
- **To work on the server by hand,** first pause the scheduler's task, or a release may start in the middle.

### Going back to a copy

The `backup` service copies the database every night, and keeps the copies of the last 7 days, of the last 4 Sundays and
of the last 3 first days of the month, plus the last 5 taken before a release
([ADR 0011](docs/adr/0011-backup-and-restore.md)). `docker compose exec backup ls -R /backups` lists them. With the
scheduler's task paused:

1. `docker compose exec backup bash /scripts/restore.sh daily/<day>.dump menu_restored` restores one into a new
   database, next to the live one, and shows the rows of each table, restored and live;
2. `docker compose stop app`;
3. this swaps the two:

   ```bash
   docker compose exec backup psql --dbname postgres \
     --command 'ALTER DATABASE menu RENAME TO menu_damaged' \
     --command 'ALTER DATABASE menu_restored RENAME TO menu'
   ```

4. `docker compose start app`: the api applies the migrations the copy does not have yet;
5. when everything is there, `docker compose exec backup dropdb menu_damaged`. What was written after the copy is only
   in that database, so look there first.

### The reverse proxy and Claude

The reverse proxy sends `/mcp` to the app without the login, and every other path through it
([ADR 0007](docs/adr/0007-authelia-and-mcp-token.md)). In claude.ai the MCP server is a custom connector: its URL is the
public address followed by `/mcp`, with the request header `authorization` set to `Bearer <token>`. In Claude Code,
`read -rs MENU_MCP_TOKEN` takes the token without showing it or keeping it in the shell's history; then
`claude mcp add --transport http menu <address>/mcp --header "Authorization: Bearer ${MENU_MCP_TOKEN}"` and
`unset MENU_MCP_TOKEN`. To change the token, write `mcp-token` again (`sudo rm mcp-token` first), run
`docker compose up --detach --force-recreate app`, and give the connector the new header.

After a 401, a client may look under `/.well-known` for an OAuth login. The app has none and answers 404 there, but at
the public address the login answers those paths first: what claude.ai makes of that is part of the first try of the
connector ([ADR 0007](docs/adr/0007-authelia-and-mcp-token.md)).

### The production image on this machine

The steps of [the first time](#the-first-time) also try the image on a developer's machine, in the repo's folder, where
the server's files already are, and git ignores the others: an image built here,
`docker build --build-arg APP_VERSION=local --tag menu:local .`, with `MENU_IMAGE=menu:local`, and an override that
publishes `127.0.0.1:3000:3000`. `docker compose down --volumes` removes the containers and the data afterwards.

## Versions held back on purpose

- **TypeScript 6.0, not 7:** TypeScript 7, the compiler rewritten in Go, has no compiler API yet, and typescript-eslint,
  madge and Angular need one ([ADR 0009](docs/adr/0009-base-versions.md)).
- **class-validator 0.14, not 0.15:** routing-controllers 0.11.3 declares `class-validator ^0.14.1` as its peer.
- **madge 8 with TypeScript 6:** madge declares TypeScript 5 as an optional peer; `overrides` in
  [package.json](package.json) gives it the project's TypeScript, which it reads without problems.
- **reflect-metadata 0.2 for routing-controllers-openapi:** it asks for `^0.1.13`, which would add a second copy of the
  library that keeps the decorators' metadata for the whole process. `overrides` in [package.json](package.json) gives
  it the api's 0.2, so one copy records and reads the metadata: `npm ls reflect-metadata` shows one version.
- **@modelcontextprotocol/server 2.5.0 for the Angular CLI too:** @angular/cli asks for exactly 2.4.0, for its own MCP
  server, which would put a second copy of the SDK next to the api's, and `@modelcontextprotocol/node` could get the
  other one. `overrides` in [package.json](package.json) gives everyone the api's 2.5.0:
  `npm ls @modelcontextprotocol/server` shows one version.

## Troubleshooting

- **`npm ci` stops with `EBADENGINE`:** the Node on your path is not 26. Run `nvm use`.
- **npm warns that an install script did not run:** npm 11 runs only the install scripts that `allowScripts` in
  [package.json](package.json) allows, and with [.npmrc](.npmrc) a dependency whose scripts nobody reviewed stops the
  install. Ten are denied, and none is needed: `@swc/core`'s only checks that the native binary is there, which npm
  installs as an optional dependency; `fsevents`, an optional macOS-only dependency, already ships its binary built;
  three come with Testcontainers: `ssh2` and `cpu-features` build optional native speed-ups that have a JavaScript
  fallback, and `protobufjs` only prints a version warning; `@scarf/scarf`, which comes with Spectral, sends install
  statistics to Scarf and does nothing Spectral needs; and four come with Angular's build tools, `esbuild`, `lmdb`,
  `msgpackr-extract` and `@parcel/watcher`, whose scripts check or build a native binary that npm already installs,
  built, as an optional dependency for the platform.
- **`npm install` stops on install scripts nobody reviewed:** a new dependency has them. Read them
  (`npm view <name> scripts` lists them), then write the choice in `allowScripts`: `false` skips them, `true` runs them.
  `npm approve-scripts <name>` and `npm deny-scripts <name>` write it too, but only for a package already installed,
  which this stop prevents.
- **`npm ls` exits with `invalid: oxc-parser@0.162.0`:** drizzle-kit asks for oxc-parser 0.157 as an optional peer, and
  Knip brings 0.162. drizzle-kit loads it only to compile `procedure()` declarations, which the schema does not use; the
  error goes away when drizzle-kit moves to a newer oxc-parser.
- **A commit is refused:** the hook names the file and the check. `npm run lint:fix` corrects what ESLint and Stylelint
  can correct by themselves; a message must start with a type such as `feat`, `fix`, `docs`, `test`, `chore`.
- **The tests print a seed:** they run in a random order; `TEST_SEED=<seed> npm test` replays an order.
- **The tests run in the Asia/Kolkata time zone:** on purpose, to catch code that uses the machine's zone;
  `TEST_TZ=Europe/Rome npm test` runs them in another one.
- **`docker compose up` stops with "bind source path does not exist":** `mcp-token`, `backups` or `scripts` is not
  there; write it as in [The first time](#the-first-time).
- **The app exits with "The token's file … cannot be read (EACCES)":** the image's user, uid 1000, cannot read
  `mcp-token`; `sudo chown 1000:1000 mcp-token`.
- **The `backup` service is unhealthy, and logs "Permission denied":** its user, uid 999, cannot write in `backups`
  (`sudo chown 999:999 backups`), or cannot read `scripts` (`chmod 755 scripts && chmod 644 scripts/*.sh`).
