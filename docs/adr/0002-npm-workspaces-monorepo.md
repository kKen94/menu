# 0002. A monorepo with npm workspaces

- **Status:** accepted, 2026-12-13
- **Criteria:** M1, D2

## Context

The web app, the api and the MCP server share the data and change together. A single person maintains them.

## Options

1. **A single repo, with one npm workspace per role.** A change to the contract changes the api and the client in the
   same commit, and there is a single CI.
2. **One repo per piece,** one for the client and one for the api. Separate versions and CI, and the contract has to be
   published and kept in sync by hand.
3. **A monorepo with a dedicated tool,** such as Nx or Turborepo. A cache and a task graph, at the price of one more
   piece to learn and update.

## Decision

Option 1, with the repo public on GitHub.

| Workspace     | What it contains                                                                                    |
| ------------- | --------------------------------------------------------------------------------------------------- |
| `dto`         | the shared contract: the data classes with their validations, constants and enums                   |
| `api`         | Koa: the app pages, the HTTP APIs, the MCP server, the database and the integrations                |
| `client`      | the Angular app, with the SDK generated from the spec                                               |
| `integration` | the tests from the outside: API with Cucumber, interface with Cypress, smoke test after the release |

At the root are `docs`, `scripts`, the docker compose file and the CI.

## Consequences

- A single `package-lock.json`, a single TypeScript version and a single `npm run verify`.
- With four workspaces, npm scripts are enough. If one day the CI becomes slow, the choice of Nx or Turborepo is
  reopened.
- The repo is public: it holds only the project, with no secrets, no personal details and nothing about the machines it
  runs on, and the CI blocks a commit that contains a secret (D2).
