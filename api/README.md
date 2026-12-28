# api

The HTTP api of menu, on Koa 3 and routing-controllers, and its MCP server
([ADR 0006](../docs/adr/0006-mcp-server-inside-api.md)). One Node process serves both, and it is the only one that
touches the database: Postgres 18 with pgvector, through Drizzle
([ADR 0005](../docs/adr/0005-data-access-with-drizzle.md)).

## Run it

From the root of the repository, with Docker running. The first command starts the development database
([compose.dev.yaml](../compose.dev.yaml)): on 127.0.0.1 only, port 55432, so it never meets another Postgres on 5432.

```bash
npm run db:dev
```

```bash
npm run dev -w api
```

The second builds the api and starts it from `dist` with the values in [.env.local](.env.local). At startup the api
applies the migrations the database does not have yet; when one fails, it stops. `npm run db:dev:stop` stops the
database and keeps its data. A value of your own, or a secret, goes in `api/.env`, which git ignores and which wins over
`.env.local`.

```bash
curl -i http://localhost:3000/api/health
```

It answers 200 with `{"status":"ok","version":"dev","database":"ok"}`, or 503 when the database does not answer.

## Environment

Every variable is required, `MENU_CLIENT_DIR` and `MENU_MCP_TOKEN_FILE` only in production: the api does not start, and
says which variable is wrong, when one is missing or invalid
([environment.config.ts](src/configs/environment.config.ts)).

| Variable              | Values                                                                                                    | In `.env.local`  |
| --------------------- | --------------------------------------------------------------------------------------------------------- | ---------------- |
| `NODE_ENV`            | `development` (readable logs), `test`, `production` (JSON)                                                | `development`    |
| `PORT`                | the port to listen on, 1 to 65535                                                                         | `3000`           |
| `LOG_LEVEL`           | `error`, `warn`, `info`, `http`, `verbose`, `debug`, `silly`                                              | `debug`          |
| `APP_VERSION`         | the running build's version, in `GET /api/health` and in the header `X-Release` of every answer           | `dev`            |
| `MENU_DATABASE_URL`   | `postgres://user:password@host:port/database`; never logged                                               | the dev database |
| `MENU_CLIENT_DIR`     | the folder of the client's build, which the api serves                                                    | not set          |
| `MENU_MCP_TOKEN_FILE` | the file with the MCP server's token: 32 characters or more of letters, digits and `-._~+/`; never logged | not set          |

Without `MENU_CLIENT_DIR` the api serves only `/api`: on a developer's machine `ng serve` serves the client. In the
image it is the client's build, which the api reads into memory when it starts and serves from there, with the routes
first: `/api` and `/mcp` never answer with a page, a path without an extension gets `index.html` for the Angular router,
except under `/.well-known`, where clients look for a site's metadata, and a file that is not there gets a 404.

Without `MENU_MCP_TOKEN_FILE` the api does not serve the MCP server, and `/mcp` gets the api's 404. A token is a secret,
so `.env.local` has none ([The MCP server](#the-mcp-server)).

## How the code is organised

The modules, who may import whom and the libraries each may use are in [docs/architecture.md](../docs/architecture.md);
the architecture specs in [\_\_tests\_\_/architecture](__tests__/architecture) check them on every test run. One of them
checks the links of every Markdown file in the repo. In short, a request goes down: controller → service → repository or
integration, with mappers turning models into dtos at the edge. Interfaces, types and enums live in
[models](src/models), never at the top of the file that uses them. A controller, an MCP tool, a service, a repository,
an integration or a middleware holds itself alone: a utility function goes in [helpers](src/helpers). A constant has a
file of its own, never beside a function nor inside it: a fixed value is in [constants.ts](src/constants.ts), a schema
in [schemas](src/schemas), and what several specs share in [mocks](__tests__/mocks).

Each kind of file has a golden example, the file to copy when you write a new one:

| Kind          | Golden example                                                                                                                                             |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| controller    | [health.controller.ts](src/controllers/health.controller.ts), and [recipe.controller.ts](src/controllers/recipe.controller.ts) for one with a query string |
| MCP tool      | [check-service.tool.ts](src/mcp/check-service.tool.ts)                                                                                                     |
| schema        | [recipe.schema.ts](src/schemas/recipe.schema.ts)                                                                                                           |
| service       | [health.service.ts](src/services/health.service.ts)                                                                                                        |
| repository    | [health.repository.ts](src/repositories/health.repository.ts), and [recipe.repository.ts](src/repositories/recipe.repository.ts) for one with tables       |
| integration   | [push.integration.ts](src/integrations/push.integration.ts)                                                                                                |
| db            | [database.db.ts](src/db/database.db.ts)                                                                                                                    |
| mapper        | [health.mapper.ts](src/mappers/health.mapper.ts)                                                                                                           |
| model         | [http-error.model.ts](src/models/http-error.model.ts)                                                                                                      |
| middleware    | [error.middleware.ts](src/middlewares/error.middleware.ts)                                                                                                 |
| helper        | [log-line.helper.ts](src/helpers/log-line.helper.ts)                                                                                                       |
| config        | [environment.config.ts](src/configs/environment.config.ts)                                                                                                 |
| spec          | [app.spec.ts](__tests__/app.spec.ts), through the real Koa app on a loopback port                                                                          |
| database spec | [health.repository.spec.ts](__tests__/repositories/health.repository.spec.ts), on a real Postgres                                                          |

To add a route: a dto in `dto/src`, a controller method with what the contract says about it, a service method, a
mapper, then register the controller in [controllers/index.ts](src/controllers/index.ts) and its tag in `OPENAPI_TAGS`,
in [constants.ts](src/constants.ts), if it is new; last, approve the new contract ([The contract](#the-contract)). A
module is imported through its alias (`@services`); the files inside a module import each other with a relative path.

To change the database: change the tables in [schema.db.ts](src/db/schema.db.ts), then, in `api/`,
`npx drizzle-kit generate --name <what-changed>`, read the SQL it writes in `src/db/migrations`, and commit both. A
migration that is not generated, such as one that installs an extension, starts with `--custom`. The architecture spec
[migrations.spec.ts](__tests__/architecture/migrations.spec.ts) fails while a change to the schema has no migration.

## The routes

| Route                                   | What it does                                                                                |
| --------------------------------------- | ------------------------------------------------------------------------------------------- |
| `GET /api/health`                       | says that the api and its database answer, and which version runs                           |
| `GET /api/recipes`                      | finds the recipes that meet the filters, and the cuisines and the tags the whole book has   |
| `GET /api/recipes/:id`                  | reads a whole recipe                                                                        |
| `PUT /api/recipes/:id/outcomes/:day`    | says how a recipe turned out on a day, in place of what was said of it before               |
| `DELETE /api/recipes/:id/outcomes/:day` | forgets how a recipe turned out on a day                                                    |
| `GET /api/plan`                         | reads seven days of the plan, and the proteins their meals give one person                  |
| `PATCH /api/plan/meals`                 | says what some meals are from now on: swapping two is saying that each is the other         |
| `GET /api/shopping`                     | reads the shopping list                                                                     |
| `POST /api/shopping/items`              | adds something to buy that is for no recipe                                                 |
| `PATCH /api/shopping/items`             | says how some lines are now: to be checked at home, to buy or taken                         |
| `DELETE /api/shopping/taken`            | takes out what is taken, once the shopping is done                                          |
| `PUT /api/shopping/recipes`             | puts several recipes in the list, as the route below does with one: all of them, or none    |
| `PUT /api/shopping/recipes/:id`         | puts a recipe's ingredients in the list, for the servings asked, in place of the ones there |
| `DELETE /api/shopping/recipes/:id`      | takes out what is there for a recipe                                                        |
| `PUT /api/alarms/:id`                   | sets the alarm of a timer, or changes it                                                    |
| `DELETE /api/alarms/:id`                | takes the alarm of a timer away                                                             |
| `GET /api/push/key`                     | reads the key a browser needs to ask for the notifications                                  |
| `PUT /api/push/device`                  | remembers a device that wants the notifications                                             |
| `GET /api/home`                         | says whether Home Assistant is connected                                                    |
| `PUT /api/home`                         | connects it, once it has answered from the address given                                    |
| `DELETE /api/home`                      | disconnects it, and forgets its address                                                     |
| `POST /api/home/receipts`               | takes a receipt: how Home Assistant says that it has done what it was told                  |

What each takes and answers is in [the contract](#the-contract); every route of the shopping list answers with the whole
of it, every route of the plan with seven days of it, and the ones of the outcomes with the whole recipe, as they are
afterwards. Nothing under `/api` writes a recipe: they come in through [the MCP server](#the-mcp-server). Every answer
under `/api` carries `Cache-Control: no-store`, so what Claude has just written is there at the next request.

## The recipes

A recipe is one row in `recipes`, with a readable id that never changes
([ADR 0016](../docs/adr/0016-readable-recipe-ids.md)), and one row for each of its ingredients, steps, notes, sources
and protein foods in the tables beside it. [recipe.repository.ts](src/repositories/recipe.repository.ts) writes them in
one transaction.

- **The rules** on what a recipe may hold are in [recipe-rules.helper.ts](src/helpers/recipe-rules.helper.ts), and the
  service applies them to whoever writes ([ADR 0003](../docs/adr/0003-contract-first.md)). A recipe that breaks some is
  refused whole, and the error lists every problem with what to do. The values to choose from and the limits are in
  `CONSTANTS.RECIPE`, which the database's enums and the tools' schemas are made of too.
- **An amount is never guessed:** a quantity has its unit; an amount in words, such as "q.b.", stays in words; an
  ingredient with neither is one whose source says nothing.
- **The proteins** of one serving are said twice ([ADR 0026](../docs/adr/0026-the-grams-of-protein-of-a-recipe.md)): the
  portions of each protein food, which the week counts, and about how many grams the whole dish gives, which only the
  page of the recipe shows. Nobody works them out from the ingredients: whoever changes the quantities changes them.
- **A change** touches the fields it gives: one left out stays, `null` empties it, a list replaces the whole saved one.
- **The search** takes what the person writes, as they would say it ([ADR 0021](../docs/adr/0021-search-words.md)). It
  takes no notice of capitals and accents, and knows a word in its other forms, written with a mistake or, when it is
  the last one, from its beginning. Besides the title, the cuisine, the tags, the subtitle and the ingredients, it looks
  in the search words: Claude writes them with the recipe, and no page shows them.
  [recipe-words.repository.ts](src/repositories/recipe-words.repository.ts) puts the closest recipes first; without
  words, the newest come first. The app and Claude search with the same service: the app gets every recipe found, and
  Claude as many as it asks for.

## The outcomes

How a recipe turned out, each day it was made ([ADR 0020](../docs/adr/0020-outcomes.md)): a row in `outcomes` for a
recipe and a day, with the rating and a few words, if any.

- **Saying it again** for the same day takes the place of what was there, the words included.
- **A recipe is `made`** for the filters once it has one, and `to_try` until then: the plan does not count.
- **They are read with their recipe,** in [recipe.repository.ts](src/repositories/recipe.repository.ts): all of them
  with the whole recipe, the last one in the lists, the one of its day with a dish of the plan.

## The plan

What there is for each lunch and each dinner ([ADR 0019](../docs/adr/0019-weekly-plan.md)): a row in `planned_meals`,
with the servings, and one in `planned_dishes` for each recipe, the main one first.

- **A change says what a meal is,** never what to do to it, so it can be asked twice; with no recipe the meal leaves the
  plan. A request changes all of its meals, or none.
- **The days** are `YYYY-MM-DD`, never a moment ([ADR 0014](../docs/adr/0014-plan-days-without-time.md)): today, and the
  Monday of a week, come from [days.helper.ts](src/helpers/days.helper.ts), in Rome's time zone.
- **The proteins** are counted at every reading, from the portions each recipe gives one person, in
  [plan.helper.ts](src/helpers/plan.helper.ts).

## The shopping list

One list, in `shopping_items` ([ADR 0018](../docs/adr/0018-shopping-list-in-the-app.md)): a line is an ingredient for a
recipe, or something for none. [shopping-items.helper.ts](src/helpers/shopping-items.helper.ts) makes the lines, and
[shopping.repository.ts](src/repositories/shopping.repository.ts) writes them.

- **Every change can be asked twice,** with the same result: what is added replaces the lines there for the same recipe,
  or for the same name, and a line is told what it is, never to change. A line that is gone is passed over.
- **What is usually at home** enters as `to_check`, and what recipes only mention (`not_bought`) never enters.
- **What is written by hand** goes to the place most recipes buy that thing from, or on the shelves.
- **Taking out what is taken** takes out what there was to check for the same shopping too, once nothing is left to buy
  for it.

## The alarms of the timers

A timer lives in the page that started it. The api only rings for it, with a notification, when the phone is locked or
the app is closed ([ADR 0022](../docs/adr/0022-timers-and-alarms.md)).

- **An alarm** is a row in `alarms`, and a wait in [alarm.service.ts](src/services/alarm.service.ts). When its time
  comes the row is read again, and it goes only once it has rung: an api that stops half way rings twice, never not at
  all. The api takes up the ones it finds when it starts.
- **A notification** goes to every device in `push_devices`. [push.integration.ts](src/integrations/push.integration.ts)
  makes the requests, and only to the push services listed in `CONSTANTS.PUSH`. One that does not get through is tried
  again three times; a device its push service no longer knows is forgotten.
- **The keys** are the one row of `push_keys`, which the api makes the first time it needs them. With other keys no
  device would take its notifications: they are copied and restored with the devices.
- **Home Assistant,** when it is connected, hears of every timer that starts, ends or is cancelled, and rings in place
  of the notification ([ADR 0024](../docs/adr/0024-home-assistant-shows-the-timers.md)).
  [home.service.ts](src/services/home.service.ts) gives each event a receipt and waits five seconds for it: without it,
  the notification goes out. [The guide](../docs/home-assistant.md) says how to connect it.
- **The log** says how many devices a notification reached, and why one did not: never where a device is, nor a key, nor
  the address of Home Assistant's webhook.

## Errors and logs

- Every error leaves with one body, `{ code, name, message, errors? }`, and never a stack trace. Throw an error from
  [models](src/models/http-error.model.ts); anything else becomes a generic 500, and the real error goes to the log,
  with the errors behind it (`cause`): Drizzle's error, and under it the driver's, which says what happened.
- A route or a method that does not exist is a 404 with the same body, and a body that is not JSON a 415: it is what
  keeps another site's page from writing ([ADR 0018](../docs/adr/0018-shopping-list-in-the-app.md)).
- Every request gets an id, sent back in `X-Request-Id` and stamped on every log line written while serving it.
- Logs are JSON lines on stdout with a UTC timestamp, readable lines in development. Never log a secret or a person's
  data.

## The contract

The contract is the OpenAPI document of every route ([ADR 0003](../docs/adr/0003-contract-first.md)):
[openapi.ts](src/openapi.ts) builds it from the controllers' decorators and the dto classes, and nobody writes it by
hand. Each route has `@OpenAPI({ summary, description })`, where the description says what the route does, what each
field holds and how the route fails, and a `@ResponseSchema` for its answer and for each error status it sends, with
`HttpErrorDto`. The 500 that any route can answer is added by openapi.ts.

[openapi.spec.ts](__tests__/contract/openapi.spec.ts):

- compares the document with the approved copy, [openapi.json](openapi.json), which the client's SDK is generated from.
  A change to a route or a dto fails the test and shows the difference: read it, then `npm run contract:approve`
  rewrites the copy, which goes in the same commit;
- lints it with Spectral's recommended rules for OpenAPI, which must find nothing, not even a hint; a rule that does not
  fit this api is turned off there, with its reason;
- checks that every error response has the error body, and that the body the api sends is an `HttpErrorDto`.

## The MCP server

[mcp.middleware.ts](src/middlewares/mcp.middleware.ts) serves the MCP server on `/mcp`, before the routes, with the
official SDK ([ADR 0006](../docs/adr/0006-mcp-server-inside-api.md)). It speaks the 2026-07-28 protocol and the 2025
one, which some Claude connections still open with, both without sessions: each request gets a server of its own. Before
the SDK reads anything:

- a request with an `Origin` header gets 403: it comes from a web page, and Claude calls from its servers;
- a request without the token in `Authorization: Bearer <token>` gets 401, with `WWW-Authenticate: Bearer`. The token is
  compared in constant time, and it never reaches the SDK or the log
  ([ADR 0007](../docs/adr/0007-authelia-and-mcp-token.md));
- a body over 1 MiB gets 413, before it is read.

Every answer of `/mcp` carries `Cache-Control: no-store`, so no cache keeps it; the ones the SDK writes carry
`no-transform` too, so no proxy holds back a stream of events to compress it.

`/mcp` is not in the contract: what it takes and returns are the tools' own schemas, which a client reads with
`tools/list`.

| Tool                        | What it does                                                         |
| --------------------------- | -------------------------------------------------------------------- |
| `check_service`             | says that the api and its database answer, and which version runs    |
| `search_recipes`            | finds the recipes close to some words, and that meet every filter    |
| `get_recipe`                | reads one whole recipe                                               |
| `create_recipe`             | saves a new recipe; an id already taken is refused                   |
| `update_recipe`             | changes the fields given of a saved recipe; no tool deletes a recipe |
| `record_outcome`            | says how a recipe turned out on a day it was made                    |
| `get_week_plan`             | reads the week a day is in, and its proteins                         |
| `plan_meals`                | says what some meals are from now on; with no recipe, not planned    |
| `get_shopping_list`         | reads the shopping list                                              |
| `add_to_shopping_list`      | adds recipes, each for its servings, and other things to buy         |
| `remove_from_shopping_list` | takes out some lines                                                 |

A tool is a class in [mcp](src/mcp), and [check-service.tool.ts](src/mcp/check-service.tool.ts) is the one to copy: a
name in snake_case, a `title`, a description that says what the tool does, what it returns and what it does not do,
strict Zod schemas for what it takes and what it returns, the four hints, and `run()`, which calls the services. The
rules are in [section 5](../docs/idea-criteria-constraints.md#5-guidelines-for-the-mcp-server) of the idea document. The
tool goes in `MCP_TOOLS`, in [mcp/index.ts](src/mcp/index.ts). Whatever it throws reaches Claude as a tool error with a
hint for what to do next and the message an HttpError carries, which is written for the caller; an unexpected error
reaches it as its status text alone, and its message goes to the log
([mcp-tool.helper.ts](src/helpers/mcp-tool.helper.ts)).

To try it on this machine, write a token in `mcp-token`, at the root of the repo, which git ignores:
`openssl rand -hex 32 > mcp-token`. Then `MENU_MCP_TOKEN_FILE=../mcp-token` in `api/.env`, `npm run dev -w api`, and,
from the root of the repo,
`claude mcp add --transport http menu-dev http://localhost:3000/mcp --header "Authorization: Bearer $(cat mcp-token)"`,
which keeps the token out of the shell's history.

## Tests

```bash
npm test
```

From the root, or `npm test -w api`, with Docker running. The specs live in [\_\_tests\_\_](__tests__), mirroring `src`,
in two Vitest projects:

- `unit`: everything that queries no database. It needs no Docker, so `npm run test:arch` and the link check of the
  pre-commit hook run without it; its database points nowhere, and a query fails at once.
- `database`: the specs in `db/` and `repositories/`, and those of the copies of the database, on a real Postgres.
  Testcontainers starts it once per run, from the image in [compose.dev.yaml](../compose.dev.yaml), and applies the
  migrations to a template; each spec copies the template into a database of its own
  ([test-database.ts](__tests__/support/test-database.ts)).

The server's own scripts ([scripts](../scripts)) are tested in `scripts/`, by running them:
[update.spec.ts](__tests__/scripts/update.spec.ts) with stand-ins for docker and curl, one case for each way an update
can end, and [backup.db.spec.ts](__tests__/scripts/backup.db.spec.ts) in Postgres's own container, where a copy is
restored and compared, and a hundred days go by.

The suite:

- refuses any connection to a host other than this machine ([network-guard.ts](__tests__/support/network-guard.ts));
- runs in a random order, printing the seed to replay it (`TEST_SEED`);
- runs in the Asia/Kolkata time zone with the en-US locale, or the zone in `TEST_TZ`;
- fails when coverage drops below the thresholds in [vitest.config.ts](vitest.config.ts).

## Troubleshooting

- **The api exits with "The environment is not valid":** the lines after it name each variable and what is wrong.
- **The api exits with "The api did not start" and `ECONNREFUSED` in the cause:** the database is not running;
  `npm run db:dev`.
- **The tests fail with "The database specs start Postgres with Docker":** Docker is not running; start it.
- **`migrations.spec.ts` fails, "nothing is left to generate":** a change to the schema has no migration yet; generate
  it as in [How the code is organised](#how-the-code-is-organised).
- **`deps()` throws "No dependencies bound":** an entry point did not call `initDeps()`; a spec gets them from
  [vitest.setup.ts](vitest.setup.ts).
- **A test fails with "Blocked by the api unit-test network guard":** the test reached for a remote host; the message
  says which line, and how to stub it.
- **`dto` cannot be found, or its types are old:** `npm run build -w dto`; `npm test` and `npm run typecheck` rebuild it
  when it changed.
