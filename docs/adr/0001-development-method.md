# 0001. The development method: checks from the first commit

- **Status:** accepted, 2026-12-13
- **Constraints:** a single maintainer, years of life, zero cost, self-hosted

## Context

The way of working and the quality bar must hold for years, with a single maintainer: workspaces by role, a generated
contract and automated checks. The question is how to start.

## Options

1. **Start from a large existing scaffold and remove what is not needed.** It is ready from day one, but it brings the
   conventions of another domain, and there is a lot of code to remove.
2. **A made-to-measure structure, with a method already proven elsewhere.** Only the pieces that are needed come in; the
   initial skeleton takes more work.
3. **Start from the framework defaults,** with `ng new` and an empty Koa api. It is the simplest, but the checks would
   come later, when the code has already grown without them.

## Decision

Option 2. The method:

- npm workspaces, with one folder per role ([0002](0002-npm-workspaces-monorepo.md));
- the contract before the code, with orval ([0003](0003-contract-first.md)), and a single format for errors:
  `{ code, name, message, errors? }`;
- every piece in its place: role files, `models/`, helpers, `CONSTANTS`;
- the checks: ESLint with angular-eslint and rxjs-x, architecture specs in Vitest, madge for cycles, Knip for files,
  exports and dependencies that nothing uses, a check of the links in the documentation, Spectral for the spec, Prettier
  for Markdown too, at most 400 lines per file and 75 per function;
- Semgrep, which blocks the merge;
- a golden example for each file type, with a JSDoc that says which rule it follows;
- `npm run verify`, which runs the CI checks locally;
- conventional commits;
- Cypress and Cucumber for the tests from the outside, and the smoke test after every release.

Not used:

- cloud services: a docker compose stack, with GitHub Actions for the CI ([0010](0010-docker-compose-and-release.md));
- a component library such as Angular Material: Tailwind instead ([0008](0008-angular-tailwind-pwa-ui.md));
- the WebSocket, until it is needed.

## Consequences

- Each file type has a golden example, copied and adapted for new files: a component, an SDK facade, a controller, a
  service, an architecture spec.
- Every check is seen failing once, by breaking a rule on purpose, before its green is trusted.
