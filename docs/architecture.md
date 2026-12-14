# Architecture: modules, dependencies and folders

> Phase 3 of the method, together with the [ADRs](adr/README.md), all accepted on 2026-12-14. When an ADR changes, the
> parts that depend on it change too.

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
      integ["Integrations: Bring and model"]
    end
    db[("Postgres with pgvector")]
    backup["Backup: pg_dump every night"]
  end
  proxy --> pages
  proxy -->|"/api"| http
  proxy -->|"/mcp, without Authelia"| mcp
  http --> svc
  mcp --> svc
  svc --> repo --> db
  svc --> integ
  integ --> bring["Bring"]
  backup --> db
```

## The api modules

Every module has its own folder in `api/src`, or a file at its root, and an architecture spec
(`api/__tests__/architecture/modules.spec.ts`) checks who can import whom. A module the table does not list cannot
exist.

| Module       | Folder or file  | What it does                                                                    | Can import                                                   |
| ------------ | --------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| app          | `app.ts`        | builds the Koa app: the middlewares and the routes, in order                    | controllers, middlewares, constants                          |
| server       | `server.ts`     | startup: environment, logger, database and migrations, listening, shutdown      | app, configs, db, deps, helpers, constants                   |
| contract     | `openapi.ts`    | the OpenAPI document of the routes, from their decorators and the dto classes   | app, helpers, models, constants                              |
| controller   | `controllers/`  | the HTTP routes and the shape of the incoming data                              | services, mappers, constants                                 |
| MCP tools    | `mcp/`          | the tools for Claude, with the Zod schemas                                      | services, mappers, constants                                 |
| middleware   | `middlewares/`  | errors, request id and access log, the MCP server's token and `Origin`          | helpers, configs, models, constants                          |
| service      | `services/`     | the data rules and the transactions                                             | repositories, integrations, helpers, models, constants, deps |
| repository   | `repositories/` | the queries: with `db/`, the only place with Drizzle                            | db, models, constants, deps                                  |
| integrations | `integrations/` | Bring and the embedding model: the only place with network access               | helpers, models, constants, deps                             |
| mapper       | `mappers/`      | from a model to a `dto`, and back                                               | models, constants                                            |
| helper       | `helpers/`      | small shared pieces: the logger, the request context, the days in `Europe/Rome` | models, constants                                            |
| model        | `models/`       | every interface, type and enum, and the HTTP errors                             | types alone (`import type`): constants, db, any library      |
| config       | `configs/`      | the environment, read and checked at startup                                    | models, constants                                            |
| dependencies | `deps.ts`       | what comes from outside, bound once by each entry point                         | models                                                       |
| constants    | `constants.ts`  | every fixed value, even one a single file reads                                 | nothing                                                      |
| database     | `db/`           | the schema, the relations, the generated migrations and the connection pool     | models, constants                                            |

Some libraries belong to a few modules only, so replacing one touches those modules and nothing else:

| Library                         | Only in                                         |
| ------------------------------- | ----------------------------------------------- |
| Koa and routing-controllers     | controllers, middlewares, app, server, contract |
| routing-controllers-openapi     | controllers, contract                           |
| class-validator-jsonschema      | contract                                        |
| the MCP SDK                     | MCP tools, middlewares, app                     |
| Drizzle and the Postgres driver | repositories, db, deps, server                  |
| `dto`                           | controllers, MCP tools, mappers, contract       |
| winston                         | helpers                                         |

The rules, checked by the architecture specs and by madge; the one on network access gets its check with the first
integration:

- controllers and MCP tools call the services, never the repositories;
- the services know neither Koa nor the MCP SDK, so they can be tested without HTTP;
- only the integrations make network requests or load the model;
- a module is imported through its alias (`@services`), which points at its barrel (`index.ts`); the files inside a
  module import each other directly, and a barrel only re-exports;
- every file in a folder carries the folder's suffix (`*.service.ts`);
- interfaces, types and enums are declared only in `models/`, in files of their own grouped by subject, never at the top
  of the file that uses them; classes only in models, controllers, services and repositories (`declarations.spec.ts`);
- a controller, a service, a repository or a middleware holds itself alone at the top of its file, and a service or a
  repository the one instance the api uses: a utility function goes in `helpers/`, a fixed value in `constants.ts`, a
  type in `models/`. Elsewhere too, a fixed value lives only in `constants.ts`, and a function a file keeps for itself
  only in `helpers/`; `server.ts` keeps the one that runs the start (`top-level.spec.ts`);
- a model imports types alone, with `import type`, so it loads nothing at run time;
- `dto` imports only its own files and class-validator;
- there are no cycles between the modules (madge, which leaves out the imports of types alone: the build erases them).

## The client modules

| Module       | Folder              | What it does                                                                                           |
| ------------ | ------------------- | ------------------------------------------------------------------------------------------------------ |
| pages        | `components/views/` | Today, Week, Shopping, Recipes and Recipe                                                              |
| pieces       | `components/utils/` | the reused pieces: the heat level, the labels, the servings                                            |
| facades      | `services/`         | one `*Service` per area, on top of the SDK, with the state in signals                                  |
| SDK          | `api/generated/`    | generated by orval from the approved contract, [api/openapi.json](../api/openapi.json); ignored by git |
| interceptors | `interceptors/`     | errors in the single format, and the expired Authelia session                                          |
| helper       | `helpers/`          | the days in `Europe/Rome`, the quantities for the servings                                             |
| styles       | `style/`            | the Tailwind theme: palette, fonts, light and dark                                                     |

The rules: pages and pieces read the facades, never the SDK; only the days helper computes "today".

## The folders

```text
menu/
├── api/
│   ├── src/
│   │   ├── controllers/  mcp/  services/  repositories/  integrations/
│   │   ├── middlewares/  mappers/  models/  helpers/  configs/
│   │   ├── db/               schema, relations, pool, migrations (the build copies them into dist)
│   │   ├── app.ts            Koa: pages, /api and /mcp
│   │   ├── deps.ts           what each entry point binds: the environment and the database
│   │   ├── constants.ts      every fixed value
│   │   └── server.ts         startup, migrations, graceful shutdown
│   └── __tests__/            unit and architecture; db and repositories on a real Postgres
├── client/src/app/           components, services, api/generated, interceptors, helpers, style
├── dto/src/                  data classes, constants, enums
├── integration/              Cucumber for the APIs, Cypress for the interface, smoke
├── docs/                     idea and criteria, architecture, adr/
├── scripts/                  backup restore and other scripts
├── compose.yaml              app, db, backup
├── compose.dev.yaml          the database for development, whose image the tests run too
├── Dockerfile
└── .github/workflows/        CI and image
```

## A recipe written from chat

1. Claude calls the tool that saves a recipe, on `/mcp`, with the token in the header.
2. The middleware checks the token and the `Origin` header; Zod checks the shape of the data.
3. The service checks the rules, for example the heat level from 1 to 9 and at least one "Taste" step (R2). If a rule
   does not hold, the tool answers with what to fix (M3).
4. The model computes the recipe's vector, and the repository saves the recipe in a transaction.
5. The tool returns the id. On reloading the page, the recipe is there (M4).
