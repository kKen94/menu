# Architecture: modules, dependencies and folders

> Phase 3 of the method, together with the [ADRs](adr/README.md) accepted by 2026-12-14. When an ADR changes, the parts
> that depend on it change too.

## Overview

```mermaid
flowchart LR
  browser["Browser or PWA"] -->|"Authelia login"| proxy
  claude["Claude: claude.ai and Claude Code"] -->|"token in the header"| proxy
  subgraph server["Server"]
    proxy["Reverse proxy with Authelia"]
    subgraph app["App service: one Node process"]
      pages["Angular pages"]
      http["HTTP API: controllers"]
      mcp["MCP server: tools"]
      svc["Services: data rules"]
      repo["Repositories: Drizzle"]
      integ["Integrations: Web Push, Home Assistant"]
    end
    db[("Postgres with pgvector")]
    backup["Backup: pg_dump every night"]
    update["Scheduler: scripts/update.sh"]
  end
  proxy --> pages
  proxy -->|"/api"| http
  proxy -->|"/mcp, without Authelia"| mcp
  http --> svc
  mcp --> svc
  svc --> repo --> db
  svc --> integ -->|"when a timer ends"| push["Push services of the browsers' makers"]
  push -->|"a notification"| browser
  integ -->|"what happens to a timer"| home["Home Assistant, when connected"]
  home -->|"a receipt"| http
  home -->|"the countdown, the ring"| phone["Its app on the phone"]
  backup --> db
  update -->|"the newest commit and its image"| github["GitHub: main and the registry"]
  update -->|"a copy first, then the new release"| app
```

## The api modules

Every module has its own folder in `api/src`, or a file at its root, and an architecture spec
(`api/__tests__/architecture/modules.spec.ts`) checks who can import whom. A module the table does not list cannot
exist.

| Module       | Folder or file  | What it does                                                                                                                                                     | Can import                                                   |
| ------------ | --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| app          | `app.ts`        | builds the Koa app: the middlewares, the MCP server, the routes and the client's files                                                                           | routing, MCP tools, middlewares, models, constants           |
| server       | `server.ts`     | startup: environment, logger, the client's files, database and migrations, the alarms still to ring, listening, shutdown                                         | app, configs, db, deps, services, helpers, constants         |
| contract     | `openapi.ts`    | the OpenAPI document of the routes, from their decorators and the dto classes                                                                                    | routing, helpers, models, constants                          |
| routing      | `routing.ts`    | how the routes are served, the same for the app and for the contract: the prefix, the validation of what comes in                                                | controllers, constants                                       |
| controller   | `controllers/`  | the HTTP routes and the shape of the incoming data                                                                                                               | services, mappers, constants                                 |
| MCP tools    | `mcp/`          | the tools for Claude, one class each with its Zod schemas                                                                                                        | services, schemas, mappers, models, constants                |
| schema       | `schemas/`      | the Zod schemas: the ones several MCP tools share, which are the shape of a recipe, of its outcomes, of the plan and of the shopping list, and the environment   | helpers, constants                                           |
| middleware   | `middlewares/`  | errors, request id and access log, the release on every answer, JSON bodies alone, the client's files, the MCP server behind its token and `Origin`              | helpers, configs, models, constants                          |
| service      | `services/`     | the data rules and the transactions                                                                                                                              | repositories, integrations, helpers, models, constants, deps |
| repository   | `repositories/` | the queries: with `db/`, the only place with Drizzle                                                                                                             | db, models, constants, deps                                  |
| integrations | `integrations/` | whatever needs the network: the notifications, through the push services of the browsers' makers, and Home Assistant, through its webhook                        | helpers, models, constants, deps                             |
| mapper       | `mappers/`      | from a model to a `dto`, and back                                                                                                                                | models, constants                                            |
| helper       | `helpers/`      | small shared pieces: the logger, the request context, the days in `Europe/Rome`, the encryption and the signature of a notification, what Home Assistant is told | models, constants                                            |
| model        | `models/`       | every interface, type and enum, and the HTTP errors                                                                                                              | types alone (`import type`): constants, db, any library      |
| config       | `configs/`      | the environment, read and checked at startup                                                                                                                     | schemas, models, constants                                   |
| dependencies | `deps.ts`       | what comes from outside, bound once by each entry point                                                                                                          | models                                                       |
| constants    | `constants.ts`  | every fixed value, even one a single file reads                                                                                                                  | nothing                                                      |
| database     | `db/`           | the tables, the relations, the generated migrations, the connection pool, the SQL that queries share                                                             | models, constants                                            |

Some libraries belong to a few modules only, so replacing one touches those modules and nothing else:

| Library                         | Only in                                                  |
| ------------------------------- | -------------------------------------------------------- |
| Koa and routing-controllers     | controllers, middlewares, routing, app, server, contract |
| routing-controllers-openapi     | controllers, contract                                    |
| class-validator-jsonschema      | contract                                                 |
| the MCP SDK                     | MCP tools, middlewares, app                              |
| Drizzle and the Postgres driver | repositories, db, deps, server                           |
| `dto`                           | controllers, MCP tools, mappers, contract                |
| Zod                             | schemas, MCP tools, configs                              |
| winston                         | helpers                                                  |

The rules, checked by the architecture specs and by madge:

- controllers and MCP tools call the services, never the repositories;
- the services know neither Koa nor the MCP SDK, so they can be tested without HTTP;
- only the integrations make network requests (`boundaries.spec.ts`);
- a module is imported through its alias (`@services`), which points at its barrel (`index.ts`); the files inside a
  module import each other directly, and a barrel only re-exports;
- every file in a folder carries the folder's suffix (`*.service.ts`);
- interfaces, types and enums are declared only in `models/`, in files of their own grouped by subject, never at the top
  of the file that uses them; classes only in models, controllers, MCP tools, services, repositories and integrations
  (`declarations.spec.ts`);
- a controller, an MCP tool, a service, a repository, an integration or a middleware holds itself alone at the top of
  its file, and a tool, a service, a repository or an integration the one instance the api uses: a utility function goes
  in `helpers/`, a type in `models/`. Elsewhere too, a function a file keeps for itself is only in `helpers/`;
  `server.ts` keeps the one that runs the start (`top-level.spec.ts`);
- a constant has a file of its own, whatever it is: a number, a table, a schema, a formatter. It never stands beside a
  function or a class, but for the one instance above, nor inside one. A fixed value of the app is in `constants.ts`, a
  schema in `schemas/`; what several tests share is in `mocks/`. It holds for the whole repo, the client, the tests and
  the tools included (`constants.spec.ts`), and the two files that cannot follow it say why in `_rules.ts`;
- a model imports types alone, with `import type`, so it loads nothing at run time;
- `dto` imports only its own files, class-validator, and class-transformer for the class of a list's items;
- there are no cycles between the modules (madge, which leaves out the imports of types alone: the build erases them).

## The client modules

Every module has its own folder in `client/src/app`, or a file at its root, and an architecture spec
(`client/src/__tests__/architecture/modules.spec.ts`) checks who can import whom. A module the table does not list
cannot exist.

| Module       | Folder or file      | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Can import                                                                              |
| ------------ | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| app          | `app.*.ts`          | the shell around every page, the providers and the routes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | pages (with `import()` only), pieces, facades, interceptors, helpers, models, constants |
| pages        | `components/views/` | Oggi, Settimana and a meal of it, Spesa, Ricette and the recipe, Impostazioni                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | pieces, facades, helpers, models, constants                                             |
| pieces       | `components/utils/` | the reused pieces: the icons, the bar of the sections, a row of filters, the search, the servings, a recipe's card, ingredients, steps and shopping, the meals of the week, their shopping and the recipes to choose from, how a recipe turned out and the place to say it, the rows of the shopping list and the field that adds to it, the timers, the switch of a setting, the connection to Home Assistant, what to say when something does not load                                                                                          | facades, helpers, models, constants                                                     |
| facades      | `services/`         | one `*Service` per area, on top of the SDK, with the state in signals                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | SDK, helpers, models, constants                                                         |
| SDK          | `api/generated/`    | generated by orval from the approved contract, [api/openapi.json](../api/openapi.json); ignored by git                                                                                                                                                                                                                                                                                                                                                                                                                                            | nothing                                                                                 |
| interceptors | `interceptors/`     | every failed request becomes an `ApiError`, the login's 401 included; every answer says which release the api runs                                                                                                                                                                                                                                                                                                                                                                                                                                | helpers, models, constants                                                              |
| helper       | `helpers/`          | the clock, the days in `Europe/Rome`, the loading of an answer and why one failed, the quantities for the servings, the filters in words and in the address, the plan as the pages show it and what a change to it says, how a recipe turned out in words, the rows of the shopping list and what the browser keeps of it, the timers in words, their alarms and their sound, the link that starts the iPhone's, what a device keeps as its own choice, what holds the app from starting again on a new release, the keyboard's place on the page | models, constants                                                                       |
| model        | `models/`           | every interface, type and enum, and the `ApiError` class                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | types alone (`import type`): constants, `dto`, any library                              |
| constants    | `constants.ts`      | every fixed value: the sections, the choices of the filters, the words of the units, of the meals, of the proteins and of the outcomes, the places of the shop, the storage keys, the time zone, the locale                                                                                                                                                                                                                                                                                                                                       | types alone: models                                                                     |

The styles are not a module: [styles.css](../client/src/styles.css) holds the Tailwind theme, the palette in light and
dark, and the font.

Some libraries belong to a few modules only, so a page never reaches the network or the browser's machinery itself:

| Library                                        | Only in              |
| ---------------------------------------------- | -------------------- |
| Angular's HTTP client (`@angular/common/http`) | interceptors, app    |
| the service worker (`@angular/service-worker`) | facades, app         |
| `dto`, with `import type` only                 | models, interceptors |

The rules; all but the last two are checked, by the architecture specs, ESLint and madge:

- pages and pieces read the facades, never the SDK: only a facade calls it, and it gives the pages signals;
- a page is loaded when it first opens (`loadComponent` in `app.routes.ts`): nothing imports a page statically, and the
  pages have no barrel;
- a component lives in a folder of its own, `name/name.component.ts` with its template `name.component.html`; the files
  of the other modules carry the folder's suffix (`*.service.ts`, `*.helper.ts`, `*.interceptor.ts`, and `*.model.ts`,
  `*.type.ts` or `*.enum.ts` in models);
- interfaces, types and enums are declared only in `models/`, in files of their own, never at the top of a component or
  a facade; classes only in models, pages, pieces, facades and the shell (`declarations.spec.ts`);
- a component, a facade or an interceptor holds itself alone at the top of its file: a utility function goes in
  `helpers/`, a type in `models/`. Elsewhere too, a function a file keeps for itself is only in `helpers/`
  (`top-level.spec.ts`);
- a constant has a file of its own, as in the api, whose `constants.spec.ts` checks the client too: a fixed value is in
  `constants.ts`, a formatter or a token in a helper's file that holds no function;
- the client takes the types of `dto` alone: its classes carry class-validator's decorators, which would end up in the
  app's bundle;
- a module is imported through its alias (`@services`), which points at its barrel; the files inside a module import
  each other directly, and a barrel only re-exports;
- only `CLOCK` reads the time, so a spec can set it; there are no cycles between the modules;
- only the days helper turns a moment into a day, a day in `Europe/Rome`;
- a page, a piece or a facade that holds something in memory alone, such as words not sent yet, says it with
  `holdAppWhile`: the app can start again by itself on a new release
  ([0023](adr/0023-an-open-app-moves-to-the-new-release.md)).

## The folders

```text
menu/
├── api/
│   ├── src/
│   │   ├── controllers/  mcp/  schemas/  services/  repositories/  integrations/
│   │   ├── middlewares/  mappers/  models/  helpers/  configs/
│   │   ├── db/               schema, relations, pool, migrations (the build copies them into dist)
│   │   ├── app.ts            Koa: pages, /api and /mcp
│   │   ├── deps.ts           what each entry point binds: the environment and the database
│   │   ├── constants.ts      every fixed value
│   │   └── server.ts         startup, migrations, graceful shutdown
│   └── __tests__/            unit, architecture and the server's scripts; what needs one, on a real Postgres
│       ├── mocks/            the data the tests share, all of it made up
│       └── support/          what the tests are written with
├── client/
│   ├── src/app/              components/views and utils, services, interceptors, helpers, models, api/generated
│   ├── src/__tests__/        the specs, mirroring app/, the architecture specs, mocks/ and support/ as in the api
│   └── public/               the icons, the manifest, the script that sets the theme before the first paint
├── dto/src/                  data classes, constants, enums
├── integration/              Cucumber for the APIs, Cypress for the interface, smoke
├── docs/                     idea and criteria, architecture, adr/
├── scripts/                  the server's backup, restore and update; the smoke test
├── compose.yaml              app, db, backup
├── compose.dev.yaml          the database for development, whose image the tests run too
├── Dockerfile
└── .github/workflows/        CI and image
```

## A timer with the phone locked

1. The person presses the duration of a step. The page starts the timer, keeps it in the browser, and sets its alarm
   with `PUT /api/alarms/:id`: in how many seconds it rings, and what the notification says
   ([0022](adr/0022-timers-and-alarms.md)).
2. The service checks the rules, writes the alarm in the database and waits for its time. After a restart it takes up
   the ones it finds there.
3. When the time comes the service reads the alarm again, because it can have been changed or taken away, and the
   integration sends the notification to each device's push service, encrypted for that device.
4. The phone shows it, with its own sound. A press opens the app on the steps of the recipe, where the timer says for
   how long it has been over.

With Home Assistant connected ([0024](adr/0024-home-assistant-shows-the-timers.md)), the api also tells it of the timer
at steps 2 and 3. Its app shows the countdown on the phone, and rings: then the notification of step 3 stays home. It
leaves only when no receipt has come back in five seconds.

On an iPhone the person can choose the phone's own timer ([0029](adr/0029-the-timer-of-the-iphone.md)). At step 1 the
page then opens the shortcut that starts it, and sets no alarm: nothing of what follows happens, and the iPhone rings.

## A recipe written from chat

1. Claude calls the tool that saves a recipe, on `/mcp`, with the token in the header.
2. The middleware checks the token and the `Origin` header; Zod checks the shape of the data.
3. The service checks the rules, for example the heat level from 1 to 9 and at least one "Taste" step (R2). If some do
   not hold, the tool answers with everything to fix (M3).
4. The repository saves the recipe in one transaction, all of it or nothing, with the words that the search will find it
   by ([0021](adr/0021-search-words.md)).
5. The tool returns the id. On reloading the page, the recipe is there (M4).
