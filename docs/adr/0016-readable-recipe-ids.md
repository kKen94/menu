# 0016. Recipe ids are readable, and never change

- **Status:** proposed, 2026-12-23
- **Criteria:** M2, M3

## Context

Every recipe needs an id: the address of its page, the plan, the outcomes and the MCP tools name a recipe by it. Claude
creates recipes from chat, and a call can come twice: a client that gets no answer tries again.

## Options

1. **A readable id, given by whoever creates the recipe,** such as `cacio-e-pepe`. It reads well in an address and in a
   chat, and the same call made twice cannot make two recipes. Whoever creates the recipe has to find a free one.
2. **A random id, made by the api.** Always free, but nobody can read it, and a call made twice makes two recipes.
3. **A readable id the api derives from the title.** Nothing to think of, but two recipes with one title need a number
   at the end, and the number would hide the one saved twice by mistake.

## Decision

Option 1. The id is given once, when the recipe is created, and never changes, not even when the title does.

## Consequences

- A new recipe whose id is taken is refused with a 409: the saved one stays as it is, and the message says what to do.
- The rules on an id are in the service, with the others: lower-case words joined by dashes, 80 characters at most.
- After a new title, the id may no longer match it. An address, a plan or an outcome that points nowhere would be worse.
- `recipe.service.spec.ts`, `recipe-rules.helper.spec.ts` and `recipe.repository.spec.ts` check all of this.
