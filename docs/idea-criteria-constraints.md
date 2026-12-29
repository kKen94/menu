# menu: idea, acceptance criteria and constraints

> Phases 1 and 2 of the project method: the idea, the criteria that say when the app is done, and the constraints.
> Written on 2026-12-13, with the decisions taken the same day (section 6). The criteria were approved on 2026-12-14,
> including the lines marked _(proposed)_, which go beyond the initial request. Since 2026-12-14 the decisions are in
> the [ADRs](adr/README.md), and the modules and folders in [architecture](architecture.md).

## 1. The idea

**The problem.** Recipes written in chat with an assistant stay as plain text, with no filters and no search. The
shopping list and the week's protein count are redone by hand, comparing the recipes line by line.

**Who it is for.** For whoever cooks and plans the week's meals, for one person or more. And for Claude, which writes
recipes and plans from chat and reads how they turned out.

**What it becomes.** A web app with recipes saved in fields, the weekly plan, a shopping list that builds itself and the
recipe to follow at the stove. There is also an MCP server, through which Claude reads and writes the same things from
chat.

**When it is done.** When all the criteria in section 2 are met.

## 2. Acceptance criteria

### Recipes

- **R1.** Every recipe has these fields:
  - title, cuisine (Italian, Japanese…) and tags;
  - base servings and total time;
  - ingredients, each with quantity, unit, name and aisle;
  - the proteins one serving gives: about how many grams, and the portions of each protein food;
  - steps, each with text, heat level from 1 to 9 if the step is on the stove, cue and duration;
  - sources, with their links;
  - track (tradition, fish, East Asian) and stimulus type (hands, palate, head, imagination);
  - who it is for (solo, for two).
- **R2.** Every recipe has at least one "Taste" step.
- **R3.** Recipes can be filtered by cuisine, tag, ingredient, maximum time, who it is for and status (to try, made).
  For example, "Japanese, under 30 minutes, for two" shows only those.
- **R4.** Search also works by meaning: "something light with fish" finds spaghetti alle vongole, even if their text
  does not contain those words.
- **R5.** Every recipe shows its past outcomes, with date, rating and notes.
- **R6** _(proposed)_. If the servings change, the quantities are recalculated.

### Week

- **S1.** Opening the app shows today's lunch and dinner first.
- **S2.** The week runs from Monday to Sunday. For each lunch and each dinner it gives the recipe and for how many
  people.
- **S3.** The week's proteins are counted automatically from the plan, with the frequencies from the CREA guidelines.

### Shopping

- **P1.** The week's shopping list builds itself from the recipes in the plan: quantities are added up, scaled to the
  servings and split by shop.
- **P2.** The app does not keep a pantry: it does not track what is already in stock and does not ask.
- **P3.** The list is a page of the app ([ADR 0018](adr/0018-shopping-list-in-the-app.md)), and nothing enters it on its
  own.
  - A button in a recipe puts its ingredients in the list, for the servings chosen; anything else is written by hand.
  - In the shop each line is ticked once it is taken, even without a network.
- **P4.** From chat, Claude adds lines to the list or removes them only when asked to.

### At the stove

- **C1.** The recipe is a normal page, not full screen. Every step shows the heat level and the cue.
- **C2.** Tapping a step's duration starts a timer named after the step. _(proposed)_ More than one can run at the same
  time, for example for the pasta and for the sauce.
- **C3.** The timer alerts with a notification that sounds even when the phone is locked or another app is open. On the
  iPhone this needs the app installed on the Home Screen and notifications allowed.
- **C2 and C3 are included only if the test on an iPhone goes well, and they come last**
  ([ADR 0015](adr/0015-timers-last.md)). How they work is in [ADR 0022](adr/0022-timers-and-alarms.md).
- **C4.** Where there is Home Assistant, its app shows a running timer on the locked phone, and rings when it ends. When
  it does not answer, the notification of C3 does ([ADR 0024](adr/0024-home-assistant-shows-the-timers.md)).
- **C5.** With a recipe open the screen can stay on by itself. It is a setting of each device, and it is off until
  somebody turns it on ([ADR 0025](adr/0025-the-settings.md)).
- **C6.** On an iPhone a timer can be the phone's own, which shows the time left on the locked phone and rings by
  itself. _(added on 2026-12-29)_ It is a setting of each device too, off until somebody turns it on, and it needs a
  shortcut ([ADR 0029](adr/0029-the-timer-of-the-iphone.md)).

### How it turned out

- **E1.** At the end of a recipe, it is marked "good", "ok" or "redo", with a few words of comment. The app adds the
  date.
- **E2.** Before suggesting a dish, Claude reads the outcomes from the MCP server.

### Access

- **A1.** The app is on the internet, behind the Authelia login. Without logging in nothing is visible, neither the
  pages nor the APIs.
- **A2.** It is responsive: it works on phone, tablet and computer, with no horizontal scrolling at widths of 360 px and
  up.
- **A3.** On the iPhone it installs as a PWA, that is on the Home Screen, and opens like an app.
- **A4.** The interface texts are in Italian.
- **A5.** A new release reaches an app that is already open without closing it, and takes away nothing of what the
  person is doing. _(added on 2026-12-27)_ How it works is in
  [ADR 0023](adr/0023-an-open-app-moves-to-the-new-release.md).
- **A6.** The installed app opens at once, whatever the network and the server are doing: missing, slow, or being
  replaced by a new release. _(added on 2026-12-28)_ How it works is in
  [ADR 0027](adr/0027-every-page-opens-from-the-phone.md) and [ADR 0028](adr/0028-after-a-release-in-part.md).

### MCP server

- **M1.** The MCP server is part of the app: it lives in the monorepo, inside the api. Claude Code and claude.ai use it.
  - Access uses a token in a header, never in the URL.
  - There is no Authelia: it would answer an MCP client with a redirect that the client cannot follow.
- **M2.** It has fewer than 15 tools, one per action:
  - search and read recipes;
  - save a new one or edit it;
  - add a meal to the plan or remove one;
  - read the week, the proteins and the shopping list;
  - record an outcome;
  - add lines to the shopping list or remove them.

  _(proposed)_ A recipe can be deleted only from the app.

- **M3.** Wrong data is rejected with a message that says what to fix, for example "level 12: the heat level goes from 1
  to 9".
- **M4.** What Claude writes from chat shows up in the app as soon as the page is reloaded.

### Data and repo

- **D1.** The data has a daily backup, and the restore has been tested at least once.
- **D2.** The repo is public on GitHub, and it holds only the project.
  - No secrets, no personal details, and nothing about the machines or the network it runs on.
  - CI blocks a commit that contains a secret.

## 3. Constraints

- **Who maintains it:** one person. So, few moving parts.
- **How long it must last:** years. It is a service for every day, not an experiment.
- **Users and load:** one or two users, negligible traffic. It shares a small server with other services: at rest the
  app must be light.
- **Costs:** zero. No paid services or APIs. The search by meaning runs on the same server too
  ([ADR 0021](adr/0021-search-words.md)).
- **Where it runs:** self-hosted, in a docker compose stack, behind a reverse proxy with the Authelia login.
- **Data and privacy:** recipes, plan, outcomes and the tastes of the people who eat. They stay on the server, with a
  backup.
- **Languages and time zones:**
  - The interface is in Italian; code, logs and configuration are in English.
  - The meals in the plan are calendar days without a time, in the Europe/Rome time zone: this way a different time zone
    does not move a dinner to the day before.
- **Stack:** the decisions taken are in section 6.
- **Security:** the app and the MCP server are on the internet.
  - For Claude, recipe text is data, never an instruction.
  - The tools never return secrets.

## 4. Method and conventions

The project follows a method with checks from the first commit.

**Adopted:**

- npm workspaces, with one folder per role: `dto`, `api`, `client`, `integration`;
- contract first: the api generates the OpenAPI spec, orval generates the Angular SDK from it, and the SDK is ignored by
  git;
- a single format for errors: `{ code, name, message, errors? }`;
- every piece in its place: role files, `models/`, helpers, `CONSTANTS`;
- the guardrails:
  - ESLint with angular-eslint and rxjs-x;
  - the architecture suites in Vitest;
  - madge, Spectral and Prettier for the Markdown files;
  - Knip, for files, exports and dependencies that nothing uses;
  - a check of the links in the documentation;
  - at most 400 lines per file and 75 per function;
- Semgrep, which blocks the merge;
- a golden example with JSDoc for each file type;
- `npm run verify`, which runs the CI checks locally;
- conventional commits, with a subject and a bulleted body;
- Cypress and Cucumber for the integration suites, and the smoke test after every deploy.

Decided in [ADR 0001](adr/0001-development-method.md); the chosen versions are in [ADR 0009](adr/0009-base-versions.md).

**Not used:**

- cloud services: the app runs in a docker compose stack, and CI runs on GitHub Actions;
- a component library such as Angular Material: Tailwind instead;
- the WebSocket, until it is needed.

**Current versions** (npm, 2026-12-13):

- Angular 22.3.3, Tailwind 4.3.5;
- `@modelcontextprotocol/server` 2.5.0 and Zod 4.6.7;
- Koa 3.3.0, routing-controllers 0.11.3 and orval 8.53.0;
- Vitest 5.1.2.

TypeScript is already at 7, but Angular 22.3.3 accepts only 6.0 (`>=6.0 <6.1` in the dependencies of
`@angular/compiler-cli`): it stays on 6.0.

## 5. Guidelines for the MCP server

The MCP server is the app's own: it is written in the monorepo, inside the api. For the protocol it uses the official
open-source SDK, just as the api uses Koa for HTTP. The rules below come from public guides, read on 2026-12-13.

- **SDK.** `@modelcontextprotocol/server` 2.5.0 is v2, which implements the 2026-07-28 specification.
  - That specification has no sessions: each request stands on its own.
  - Some Claude connections still open with the 2025 protocol's `initialize`, without asking first: the server answers
    them too, again without sessions, as the SDK's `createMcpHandler` does by default
    ([Claude, elicitation](https://claude.com/docs/connectors/building/elicitation), read on 2026-12-14).
  - The tool schemas are in Zod 4.
  - Sources: [README](https://github.com/modelcontextprotocol/typescript-sdk) and
    [specification changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog).
- **Tools.** The source is Anthropic's guide to building MCP servers, in the section on
  [tool-design](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/mcp-server-dev/skills/build-mcp-server):
  - fewer than 15 tools, one per action, with reading and writing in separate tools;
  - the description says what the tool does, what it returns and what it does not do, and a `title` names it for people
    ([Claude, review criteria](https://claude.com/docs/connectors/building/review-criteria), read on 2026-12-14);
  - the description gives Claude no orders: an order there counts as prompt injection;
  - strict parameters, that is allowed values, minimum and maximum, and each one described;
  - after a write, the tool returns the id of what it created;
  - a long result is truncated, and says so: "10 recipes out of 84: narrow the search";
  - an error comes back as a tool result, with a hint for retrying;
  - data also comes back in structured form (`structuredContent` with `outputSchema`), always with the fallback text.
- **Annotations.** Claude expects `readOnlyHint` and `destructiveHint` on every tool
  ([Claude, MCP](https://claude.com/docs/connectors/building/mcp)).
- **Access.** Custom connectors accept a static token in a header such as `authorization`. The documentation says never
  to accept it in the URL, because URLs end up in logs and proxies
  ([Claude, authentication](https://claude.com/docs/connectors/building/authentication)).
- **Claude's limits** ([Claude, servers for connectors](https://claude.com/docs/connectors/building/index)):
  - a result can be up to about 150,000 characters on claude.ai and 25,000 tokens in Claude Code;
  - a call lasts at most 240 seconds on claude.ai.
- **Transport security**
  ([Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)):
  - the server checks the `Origin` header and answers 403 if it is not valid, to protect against DNS rebinding;
  - it requires authentication on every request.

## 6. Decisions

### Taken on 2026-12-13

1. **Monorepo:** a single public repo, with the npm workspaces from section 4.
2. **MCP server inside the api,** as a second entry point next to the controllers, with the same services. The reverse
   proxy has two routes: one with Authelia for the app, one with the token for the MCP server.
3. **Database:** Postgres, with the pgvector extension for semantic search. Changed on 2026-12-27: the search finds by
   words that say what a recipe is like, without vectors ([ADR 0021](adr/0021-search-words.md)).
4. **Docker compose stack** ([ADR 0010](adr/0010-docker-compose-and-release.md)): `app`, which serves the pages, the api
   and the MCP server; `db`, a Postgres of its own; and `backup`, which runs the dump every night.
5. **Bring directly,** with a dedicated Bring account that shares the shopping list. Changed on 2026-12-27: the list
   lives in the app ([ADR 0018](adr/0018-shopping-list-in-the-app.md)).
6. **PWA:** yes.
7. **Styles:** Tailwind 4 with plain CSS, without SCSS.
   - Tailwind says not to use it with Sass: it already acts as a preprocessor, and nesting and variables are plain CSS
     today ([Tailwind, compatibility](https://tailwindcss.com/docs/compatibility)).
   - Angular installs it with `ng add tailwindcss` ([Angular guide](https://angular.dev/guide/tailwind)).
8. **TypeScript for everything:** app, api and MCP server.

### Open on 2026-12-13, now in the ADRs

Since 2026-12-14 each one has its own ADR: number 1 in [0015](adr/0015-timers-last.md), number 2 in
[0013](adr/0013-bring-with-dedicated-account.md), numbers 3 and 5 in [0007](adr/0007-authelia-and-mcp-token.md), number
4 in [0012](adr/0012-semantic-search.md), number 6 in [0010](adr/0010-docker-compose-and-release.md) and number 7 in
[0011](adr/0011-backup-and-restore.md).

1. **Timers (C2, C3): they are included only if they ring properly, and they come last.** What is known:
   - with the phone locked, the server sends a push notification. On the iPhone this works for apps added to the Home
     Screen, since iOS 16.4 ([WebKit](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/));
   - the sound cannot be chosen: the options of a web notification only have "silent, yes or no"
     ([Notifications specification](https://notifications.spec.whatwg.org/#dictdef-notificationoptions)). So the
     standard notification sound plays, once, and it does not keep going like an alarm;
   - with the phone on silent it does not ring, and a Focus mode can hold it back;
   - on iOS 16.4 web apps had no "Sounds" switch in the notification settings, and notifications arrived silent
     ([WebKit, bug 254969](https://bugs.webkit.org/show_bug.cgi?id=254969)). Apple took it over outside WebKit: how it
     behaves today must be checked on the phone;
   - with the page open, the page plays the sound, and it can repeat until "stop" is tapped.

   **The test:** a minimal page on the app's domain, installed on an iPhone, with a one-minute timer. It is tried with
   the phone locked, on silent and with the page open. If the sound is not enough, the timers stay only inside the open
   page, or they are dropped. Notifications need a key pair (VAPID), which is a secret, and the server must keep track
   of the running timers. Since [ADR 0022](adr/0022-timers-and-alarms.md) the test is made with the timers themselves.

2. **The Bring API:** open-source integrations use an unofficial one. It must be checked whether Bring documents and
   allows it, and whether it works with a dedicated account. No longer needed since
   [ADR 0018](adr/0018-shopping-list-in-the-app.md).
3. **PWA and Authelia on an iPhone:** to be tested at the first release, without waiting for the timers.
   - The login inside the installed app.
   - The session expiring while the app is open.
   - The manifest and the icons: the browser usually downloads them without cookies, so Authelia might block them.
4. **The model for semantic search:** which one, and whether it runs inside the api or in a separate container. No
   longer needed since [ADR 0021](adr/0021-search-words.md).
5. **The MCP server token in a header:** to be tested with a claude.ai connector before relying on it.
6. **Where it runs and how it moves:** on which machine, and how it is moved to another one.
7. **Backup:** how and where, and the restore test for criterion D1.

## Next step

The clickable prototype of the screens has been ready since 2026-12-13. The ADRs, all accepted, and the module map have
been ready since 2026-12-14. The app has been online since 2026-12-23, and has had the recipes, the shopping list, the
weekly plan, the outcomes, the search by meaning and the timers since 2026-12-27. A real Home Assistant has been tried:
on an iPhone its countdown does not show, while the phone's own timer starts from the app
([ADR 0029](adr/0029-the-timer-of-the-iphone.md)). Still to be tried on an iPhone is the notification of the app:
locked, in silent mode and with the page open ([ADR 0022](adr/0022-timers-and-alarms.md)).
