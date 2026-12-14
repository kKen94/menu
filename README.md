# menu

A recipe book and weekly meal planner. Recipes are kept as structured data (ingredients with their quantities, steps
with the burner level, what to watch for and how long), so the app can filter them, search them by meaning, plan the
week and build the shopping list. An MCP server inside the api lets an assistant write recipes and plans directly.

The project is at its first step: the api skeleton with its database, one route (`GET /api/health`, which also asks
Postgres) and every check that later code has to pass. Where it is going:

- [docs/idea-criteria-constraints.md](docs/idea-criteria-constraints.md): the idea, the acceptance criteria, the
  constraints;
- [docs/architecture.md](docs/architecture.md): the modules, who may import whom, the folders;
- [docs/adr](docs/adr/README.md): the decisions, one page each, with the reasons.

## Workspaces

| Folder | What it is                                                                  | README                         |
| ------ | --------------------------------------------------------------------------- | ------------------------------ |
| `dto/` | the classes the api and the client exchange, validated with class-validator | [dto/README.md](dto/README.md) |
| `api/` | the HTTP api and, later, the MCP server, on Koa and routing-controllers     | [api/README.md](api/README.md) |

The client (Angular) and the integration tests come next, each in its own workspace.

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

The last two start the development database, then the api on port 3000 with the values in
[api/.env.local](api/.env.local); `GET /api/health` answers `{"status":"ok","version":"dev","database":"ok"}`.

## Commands

All of them run from the root.

| Command                           | What it does                                                                                                                              |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run verify`                  | everything CI runs: dto build, type check, lint, format check, secret scan, cycles, unused code, tests, build                             |
| `npm run build`                   | builds dto, then the api into `api/dist`                                                                                                  |
| `npm run typecheck`               | type-checks the api, its tests and its configuration                                                                                      |
| `npm run lint`                    | ESLint on dto and the api, with the rules in [eslint.base.js](eslint.base.js), no warning allowed                                         |
| `npm run format` / `format:check` | Prettier on every file it knows: writes, or only checks                                                                                   |
| `npm run secrets`                 | secretlint on every file, so a token or a key never reaches a commit                                                                      |
| `npm run check:circular`          | madge: no import cycle in `api/src`                                                                                                       |
| `npm run knip`                    | Knip: no file, export or dependency that nothing uses                                                                                     |
| `npm test` / `npm run test:arch`  | the api tests with coverage, the database ones on Postgres in Docker / the architecture specs only                                        |
| `npm run db:dev` / `db:dev:stop`  | starts / stops the development database of [compose.dev.yaml](compose.dev.yaml), keeping its data                                         |
| `npm run test:links`              | the links of every Markdown file: the files and headings they point to exist, in git                                                      |
| `npm run contract:approve`        | rewrites [api/openapi.json](api/openapi.json), the approved contract, from the routes: run it after reading the difference the tests show |

## Git hooks

`npm ci` installs them, through husky. Before a commit, the hook checks the staged files: Prettier, secretlint, and
ESLint on the TypeScript of dto and the api; when a Markdown file is staged, it checks the links of every Markdown file.
It changes nothing: fix the file and stage it again. The commit message must be a conventional commit,
`type(scope): Subject` (commitlint), for example `feat(api): Add the recipes route`.

## Versions held back on purpose

- **TypeScript 6.0, not 7:** TypeScript 7, the compiler rewritten in Go, has no compiler API yet, and typescript-eslint,
  madge and Angular need one ([ADR 0009](docs/adr/0009-base-versions.md)).
- **class-validator 0.14, not 0.15:** routing-controllers 0.11.3 declares `class-validator ^0.14.1` as its peer.
- **madge 8 with TypeScript 6:** madge declares TypeScript 5 as an optional peer; `overrides` in
  [package.json](package.json) gives it the project's TypeScript, which it reads without problems.
- **reflect-metadata 0.2 for routing-controllers-openapi:** it asks for `^0.1.13`, which would add a second copy of the
  library that keeps the decorators' metadata for the whole process. `overrides` in [package.json](package.json) gives
  it the api's 0.2, so one copy records and reads the metadata: `npm ls reflect-metadata` shows one version.

## Troubleshooting

- **`npm ci` stops with `EBADENGINE`:** the Node on your path is not 26. Run `nvm use`.
- **npm warns that an install script did not run:** npm 11 runs only the install scripts that `allowScripts` in
  [package.json](package.json) allows, and with [.npmrc](.npmrc) a dependency whose scripts nobody reviewed stops the
  install. Six are denied, and none is needed: `@swc/core`'s only checks that the native binary is there, which npm
  installs as an optional dependency; `fsevents`, an optional macOS-only dependency, already ships its binary built;
  three come with Testcontainers: `ssh2` and `cpu-features` build optional native speed-ups that have a JavaScript
  fallback, and `protobufjs` only prints a version warning; and `@scarf/scarf`, which comes with Spectral, sends install
  statistics to Scarf and does nothing Spectral needs.
- **`npm install` stops on install scripts nobody reviewed:** a new dependency has them. Read them
  (`npm view <name> scripts` lists them), then write the choice in `allowScripts`: `false` skips them, `true` runs them.
  `npm approve-scripts <name>` and `npm deny-scripts <name>` write it too, but only for a package already installed,
  which this stop prevents.
- **`npm ls` exits with `invalid: oxc-parser@0.162.0`:** drizzle-kit asks for oxc-parser 0.157 as an optional peer, and
  Knip brings 0.162. drizzle-kit loads it only to compile `procedure()` declarations, which the schema does not use; the
  error goes away when drizzle-kit moves to a newer oxc-parser.
- **A commit is refused:** the hook names the file and the check. `npm run format` fixes the formatting; a message must
  start with a type such as `feat`, `fix`, `docs`, `test`, `chore`.
- **The tests print a seed:** they run in a random order; `TEST_SEED=<seed> npm test` replays an order.
- **The tests run in the Asia/Kolkata time zone:** on purpose, to catch code that uses the machine's zone;
  `TEST_TZ=Europe/Rome npm test` runs them in another one.
