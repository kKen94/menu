# client

The web app of menu: Oggi, Settimana, Spesa and Ricette, on zoneless Angular 22 with Tailwind 4, installable on the
phone as a PWA ([ADR 0008](../docs/adr/0008-angular-tailwind-pwa-ui.md)). It reaches the api only through the SDK that
orval generates from the approved contract, [api/openapi.json](../api/openapi.json)
([ADR 0003](../docs/adr/0003-contract-first.md)). The pages are in Italian; the code, like the rest of the repo, is in
English.

## Run it

From the root of the repository, with the api running ([api/README.md](../api/README.md#run-it)):

```bash
npm start -w client
```

It builds dto, generates the SDK and serves the app on http://localhost:4200, passing `/api` to the api on port 3000
([proxy.conf.json](proxy.conf.json)). When the api does not answer, a notice under the header says so.

## The SDK

`npm run generate:api -w client` writes it into `src/app/api/generated`, which git ignores: start, build, type check,
lint and test generate it first. orval writes one Angular service per tag of the contract
([orval.config.ts](orval.config.ts)); then [finalize-api.mjs](scripts/finalize-api.mjs):

- renames each `<Tag>Service` to `<Tag>Controller`: it is the api's controller seen from the client, and the name leaves
  `*Service` to the client's facades;
- turns a generated model that `dto` already defines into a re-export of the `dto` type, so a type the api and the
  client share has one definition;
- writes the barrel the `@api` alias points at.

## How the code is organised

The modules, who may import whom and the libraries each may use are in
[docs/architecture.md](../docs/architecture.md#the-client-modules); the architecture specs in
[src/\_\_tests\_\_/architecture](src/__tests__/architecture) check them on every test run. In short: a page reads a
facade (`services/`), the facade calls the SDK and gives the page signals, and every failed request becomes an
`ApiError`. Interfaces, types and enums live in [models](src/app/models), each in a file of its own (`*.model.ts`,
`*.type.ts`, `*.enum.ts`), never at the top of a component or a facade. A component, a facade or an interceptor holds
itself alone: a utility function goes in [helpers](src/app/helpers), a fixed value in
[constants.ts](src/app/constants.ts).

Each kind of file has a golden example, the file to copy when you write a new one:

| Kind        | Golden example                                                                                                 |
| ----------- | -------------------------------------------------------------------------------------------------------------- |
| page        | [today.component.ts](src/app/components/views/today/today.component.ts), with its template next to it          |
| piece       | [theme-switch.component.ts](src/app/components/utils/theme-switch/theme-switch.component.ts)                   |
| facade      | [health.service.ts](src/app/services/health.service.ts), which calls the SDK                                   |
| interceptor | [error.interceptor.ts](src/app/interceptors/error.interceptor.ts)                                              |
| helper      | [days.helper.ts](src/app/helpers/days.helper.ts)                                                               |
| model       | [nav-link.model.ts](src/app/models/nav-link.model.ts), [theme-mode.type.ts](src/app/models/theme-mode.type.ts) |
| spec        | [today.component.spec.ts](src/__tests__/components/today.component.spec.ts), with a fixed clock                |

To add a page: a folder in `components/views/` with the component and its template, a route in
[app.routes.ts](src/app/app.routes.ts) that loads it with `loadComponent` and gives it a title, and, for a section, its
link in `NAV_LINKS` in [constants.ts](src/app/constants.ts). The time comes from `CLOCK`, and a day is a day in
`Europe/Rome` ([ADR 0014](../docs/adr/0014-plan-days-without-time.md)), from the days helper.

## Theme and installation

- The palette is in [styles.css](src/styles.css): each color holds its light and its dark value. The switch in the
  header (Auto, Chiaro, Scuro) saves the choice in the browser, and [theme.js](public/theme.js) sets it again before the
  first paint, so a page never flashes the other theme.
- The production build adds the service worker ([ngsw-config.json](ngsw-config.json)). It caches the app and never the
  data, and a page that opens asks the server first, so what the assistant writes from chat shows up on the next load.
  The manifest and the icons are in [public](public).

## Tests

```bash
npm test -w client
```

From the root, or `npm test` for every workspace. The specs live in [src/\_\_tests\_\_](src/__tests__), mirroring
`src/app`, in two Vitest projects:

- `app`: the components, facades, interceptors and helpers, in a simulated browser (jsdom) with Angular's TestBed.
  [component-templates.spec.ts](src/__tests__/components/component-templates.spec.ts) renders every component's
  template, and an unknown element or property fails it.
- `architecture`: the rules on the source files, in Node; `npm run test:arch -w client` runs them alone.

The suite runs in a random order, printing the seed to replay it (`TEST_SEED`), in the Asia/Kolkata time zone with the
en-US locale (or the zone in `TEST_TZ`), so a day worked out in the device's zone, or a text written without the Italian
locale, fails. It fails when coverage drops below the thresholds in [vitest.config.ts](vitest.config.ts).

## Troubleshooting

- **`Cannot find module '@api'`, or the SDK does not match the contract:** `npm run generate:api -w client`.
- **`dto` cannot be found, or its types are old:** `npm run build -w dto`; start, build and type check rebuild it.
- **Every page says «Il server non risponde»:** the api is not running on port 3000, or its database is down;
  `curl -i http://localhost:3000/api/health` says which.
- **A release broke the installed app, and the phones keep the broken version:** serve `safety-worker.js`, which the
  build writes next to `ngsw-worker.js`, in its place. The browser fetches it at the next page load, and a few seconds
  later it unregisters the service worker and deletes its caches.
