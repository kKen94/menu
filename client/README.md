# client

The web app of menu: Oggi, Settimana, Spesa, Ricette and Impostazioni, on zoneless Angular 22 with Tailwind 4,
installable on the phone as a PWA ([ADR 0008](../docs/adr/0008-angular-tailwind-pwa-ui.md)). It reaches the api only
through the SDK that orval generates from the approved contract, [api/openapi.json](../api/openapi.json)
([ADR 0003](../docs/adr/0003-contract-first.md)). The pages are in Italian; the code, like the rest of the repo, is in
English.

## Run it

From the root of the repository, with the api running ([api/README.md](../api/README.md#run-it)):

```bash
npm start -w client
```

It builds dto, generates the SDK and serves the app on http://localhost:4200, passing `/api` to the api on port 3000
([proxy.conf.json](proxy.conf.json)). When the api does not answer, the page that asked for something says so, and tries
again at a press.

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
itself alone: a utility function goes in [helpers](src/app/helpers). A constant has a file of its own, never beside a
function nor inside it: a fixed value is in [constants.ts](src/app/constants.ts), and what several specs share in
[mocks](src/__tests__/mocks).

Each kind of file has a golden example, the file to copy when you write a new one:

| Kind        | Golden example                                                                                                                                                                                                                          |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| page        | [recipes.component.ts](src/app/components/views/recipes/recipes.component.ts), with its template next to it                                                                                                                             |
| piece       | [theme-switch.component.ts](src/app/components/utils/theme-switch/theme-switch.component.ts)                                                                                                                                            |
| facade      | [recipe.service.ts](src/app/services/recipe.service.ts), which calls the SDK                                                                                                                                                            |
| interceptor | [error.interceptor.ts](src/app/interceptors/error.interceptor.ts)                                                                                                                                                                       |
| helper      | [days.helper.ts](src/app/helpers/days.helper.ts)                                                                                                                                                                                        |
| model       | [nav-link.model.ts](src/app/models/nav-link.model.ts), [theme-mode.type.ts](src/app/models/theme-mode.type.ts)                                                                                                                          |
| spec        | [today.component.spec.ts](src/__tests__/components/today.component.spec.ts), with a fixed clock, and [recipes.component.spec.ts](src/__tests__/components/recipes.component.spec.ts), a page with the api's answers written in the spec |

To add a page: a folder in `components/views/` with the component and its template, a route in
[app.routes.ts](src/app/app.routes.ts) that loads it with `loadComponent` and gives it a title, and, for a section, its
link in `NAV_LINKS` in [constants.ts](src/app/constants.ts). The time comes from `CLOCK`, and a day is a day in
`Europe/Rome` ([ADR 0014](../docs/adr/0014-plan-days-without-time.md)), from the days helper.

## The data on the pages

- **A facade keeps the last answer,** and a page opens with it: the list is there when going back from a recipe, and a
  recipe opens with what the list knew of it. The new answer takes its place when it arrives. The page asks again when
  it comes back into view, or the network does, because Claude writes from chat while the app stays open.
- **When something does not load,** [load-problem](src/app/components/utils/load-problem/load-problem.component.ts) says
  why and gives the way out: try again, or log in again when the login has expired, for which it answers 401
  ([ADR 0007](../docs/adr/0007-authelia-and-mcp-token.md)). When an older answer is on the page it stays, with one line
  over it.
- **The address holds the filters of Ricette:** `/ricette?cucina=Giappone&minuti=30` opens the list filtered. A value it
  cannot have is left out ([recipe-query.helper.ts](src/app/helpers/recipe-query.helper.ts)).
- **The address holds the week too:** `/settimana?dal=2026-12-28` opens the week of that day, and with `ricetta=<id>` it
  opens with that recipe looking for its place, as from the recipe's own page. A meal has an address of its own,
  `/settimana/2026-12-29/cena`, where its recipes are chosen.
- **The plan shows what the server answered** ([plan.service.ts](src/app/services/plan.service.ts),
  [ADR 0019](../docs/adr/0019-weekly-plan.md)): every change gives back the seven days as they are afterwards. While it
  is on its way the page says so, and when it does not get through the plan stays as it was, with a way to try again. In
  the week, the last change can be taken back.
- **How a recipe turned out takes one press** ([outcome.service.ts](src/app/services/outcome.service.ts),
  [ADR 0020](../docs/adr/0020-outcomes.md)). It shows before the api has answered, and goes back to what it was when it
  does not get through, with a way to try again. The api answers with the recipe, and the plan that is open has it too.
  A recipe opened from a day that is over has that day in its address (`giorno`), and `#esito` opens it on its outcomes.
- **The browser keeps how far the cooking is,** the servings chosen and the steps done, for the 12 hours after the last
  change ([cooking.service.ts](src/app/services/cooking.service.ts)): it is this device's alone, and the server knows
  nothing of it.
- **A press on the duration of a step starts its timer** ([timer.service.ts](src/app/services/timer.service.ts),
  [ADR 0022](../docs/adr/0022-timers-and-alarms.md)). The browser keeps the timers, and the clock says how long each
  still has. They stay at the bottom of every page, in
  [timer-dock](src/app/components/utils/timer-dock/timer-dock.component.ts), and one that has ended plays a sound until
  somebody stops it ([chime.service.ts](src/app/services/chime.service.ts)). For when the app is closed,
  [alarm.service.ts](src/app/services/alarm.service.ts) has the api send a notification, and
  [notification.service.ts](src/app/services/notification.service.ts) asks the person to allow them, once. They need the
  service worker, so on `ng serve` there are none; on an iPhone they need the app on the Home Screen. Under the timers a
  line says when they are heard only with the app open. What Home Assistant made of the last timer comes with the api's
  answer ([home.service.ts](src/app/services/home.service.ts),
  [ADR 0024](../docs/adr/0024-home-assistant-shows-the-timers.md)): when it has it, it is the one that rings.
- **On an iPhone the same press can start the phone's own timer**
  ([phone-timer.service.ts](src/app/services/phone-timer.service.ts),
  [ADR 0029](../docs/adr/0029-the-timer-of-the-iphone.md)): it opens a shortcut that the person has made. For that timer
  the app is silent and sets no alarm, until a pause or one more minute makes it the app's again.
- **The settings of the device stay in its browser,** and Home Assistant's, which is the same for all, on the server
  ([ADR 0025](../docs/adr/0025-the-settings.md)). A page that wants the screen to stay on says it with `keepOnHere`
  ([screen.service.ts](src/app/services/screen.service.ts)), and it does when the person has chosen so.
- **The shopping list works in a shop without a network** ([shopping.service.ts](src/app/services/shopping.service.ts),
  [ADR 0018](../docs/adr/0018-shopping-list-in-the-app.md)). The browser keeps the last list that arrived and the ticks
  the server does not know yet. A tick shows at once, and leaves before the next request, whichever it is: at the next
  tick, when the network is back, when the page comes back into view or opens again. Requests leave one at a time,
  because each answers with the whole list. What several recipes need is one row, added up in
  [shopping.helper.ts](src/app/helpers/shopping.helper.ts).
- **The app moves to a new release by itself** ([release.service.ts](src/app/services/release.service.ts),
  [ADR 0023](../docs/adr/0023-an-open-app-moves-to-the-new-release.md)): when the person comes back to it, on the same
  page and at the same height, or as they go to another section. It waits while something would be lost, so whatever a
  component or a facade holds in memory alone, and the person would miss, says it with `holdAppWhile`
  ([hold.helper.ts](src/app/helpers/hold.helper.ts)) and has its case in [holds.spec.ts](src/__tests__/holds.spec.ts).

## Theme and installation

- The palette is in [styles.css](src/styles.css): each color holds its light and its dark value. The switch in the
  header (Auto, Chiaro, Scuro) saves the choice in the browser, and [theme.js](public/theme.js) sets it again before the
  first paint, so a page never flashes the other theme.
- The production build adds Angular's service worker ([ngsw-config.json](ngsw-config.json)). It caches the app and never
  the data, and every page opens from the copy on the phone, whatever the network does
  ([ADR 0027](../docs/adr/0027-every-page-opens-from-the-phone.md),
  [ADR 0028](../docs/adr/0028-after-a-release-in-part.md)). The script the app registers,
  [service-worker.js](public/service-worker.js), is ours: it starts Angular's and puts a net under it, so a proxy with
  no app behind it, or a release that comes down in part, never takes the app off the phone. The manifest and the icons
  are in [public](public).
- When the login has expired a page says so, and the way out asks the server for that same page
  ([from-server.helper.ts](src/app/helpers/from-server.helper.ts)): the login answers in its place.
- The build warns when the first download, what a phone waits for the first time, goes over the 450 kB in
  [angular.json](angular.json). It is 443 kB, 113 on the wire: roughly 289 are Angular's, its router's and RxJS's, 120
  the app's own, 34 the styles. The pieces are in it, because the shell takes its own from the same barrel; the pages
  are not, and load once the first one is there. `npx ng build --stats-json` writes what fills it in
  `dist/browser-stats.json`.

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
- **Ricette says «Qualcosa non ha funzionato»:** the api is not running on port 3000, or its database is down;
  `curl -i http://localhost:3000/api/health` says which.
- **A release broke the installed app, and the phones keep the broken version:** serve `safety-worker.js`, which the
  build writes, as `service-worker.js`. The browser fetches it at the next page load, and a few seconds later it
  unregisters the service worker and deletes its caches.
