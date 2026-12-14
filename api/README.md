# api

The HTTP api of menu, on Koa 3 and routing-controllers, and later its MCP server
([ADR 0006](../docs/adr/0006-mcp-server-inside-api.md)). One Node process serves both, and it is the only one that
touches the database.

## Run it

From the root of the repository:

```bash
npm run dev -w api
```

It builds the api and starts it from `dist` with the values in [.env.local](.env.local). A value of your own, or a
secret, goes in `api/.env`, which git ignores and which wins over `.env.local`.

```bash
curl -i http://localhost:3000/api/health
```

## Environment

Every variable is required: the api does not start, and says which variable is wrong, when one is missing or invalid
([environment.config.ts](src/configs/environment.config.ts)).

| Variable      | Values                                                       | In `.env.local` |
| ------------- | ------------------------------------------------------------ | --------------- |
| `NODE_ENV`    | `development` (readable logs), `test`, `production` (JSON)   | `development`   |
| `PORT`        | the port to listen on, 1 to 65535                            | `3000`          |
| `LOG_LEVEL`   | `error`, `warn`, `info`, `http`, `verbose`, `debug`, `silly` | `debug`         |
| `APP_VERSION` | the running build's version, which `GET /api/health` returns | `dev`           |

## How the code is organised

The modules, who may import whom and the libraries each may use are in [docs/architecture.md](../docs/architecture.md);
the architecture specs in [\_\_tests\_\_/architecture](__tests__/architecture) check them on every test run. One of them
checks the links of every Markdown file in the repo. In short, a request goes down: controller → service → repository or
integration, with mappers turning models into dtos at the edge.

Each kind of file has a golden example, the file to copy when you write a new one:

| Kind       | Golden example                                                                    |
| ---------- | --------------------------------------------------------------------------------- |
| controller | [health.controller.ts](src/controllers/health.controller.ts)                      |
| service    | [health.service.ts](src/services/health.service.ts)                               |
| mapper     | [health.mapper.ts](src/mappers/health.mapper.ts)                                  |
| model      | [http-error.model.ts](src/models/http-error.model.ts)                             |
| middleware | [error.middleware.ts](src/middlewares/error.middleware.ts)                        |
| helper     | [logger.helper.ts](src/helpers/logger.helper.ts)                                  |
| config     | [environment.config.ts](src/configs/environment.config.ts)                        |
| spec       | [app.spec.ts](__tests__/app.spec.ts), through the real Koa app on a loopback port |

To add a route: a dto in `dto/src`, a controller method, a service method, a mapper, then register the controller in
[controllers/index.ts](src/controllers/index.ts) if it is new. A module is imported through its alias (`@services`); the
files inside a module import each other with a relative path.

## Errors and logs

- Every error leaves with one body, `{ code, name, message, errors? }`, and never a stack trace. Throw an error from
  [models](src/models/http-error.model.ts); anything else becomes a generic 500, and the real error goes to the log.
- A route or a method that does not exist is a 404 with the same body.
- Every request gets an id, sent back in `X-Request-Id` and stamped on every log line written while serving it.
- Logs are JSON lines on stdout with a UTC timestamp, readable lines in development. Never log a secret or a person's
  data.

## Tests

```bash
npm test
```

From the root, or `npm test -w api`. The specs live in [\_\_tests\_\_](__tests__), mirroring `src`. The suite:

- refuses any connection to a host other than this machine ([network-guard.ts](__tests__/setup/network-guard.ts));
- runs in a random order, printing the seed to replay it (`TEST_SEED`);
- runs in the Asia/Kolkata time zone with the en-US locale, or the zone in `TEST_TZ`;
- fails when coverage drops below the thresholds in [vitest.config.ts](vitest.config.ts).

## Troubleshooting

- **The api exits with "The environment is not valid":** the lines after it name each variable and what is wrong.
- **`deps()` throws "No dependencies bound":** an entry point did not call `initDeps()`; a spec gets them from
  [vitest.setup.ts](vitest.setup.ts).
- **A test fails with "Blocked by the api unit-test network guard":** the test reached for a remote host; the message
  says which line, and how to stub it.
- **`dto` cannot be found, or its types are old:** `npm run build -w dto`; `npm test` and `npm run typecheck` rebuild it
  when it changed.
