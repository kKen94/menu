# dto

The classes the api and the client exchange: what a route receives and what it answers. The api validates them with
class-validator, and the client uses the same classes, so the two cannot disagree about a field.

## Rules

- A dto file imports only its own package's files, class-validator, and `Type` from class-transformer: nothing from the
  server or from a browser. An architecture spec in the api checks it.
- One class per file, named `*.dto.ts`, exported from [src/index.ts](src/index.ts).
- Each field has its validation decorator and a short comment saying what it holds. A field that holds other dtos has
  `@ValidateNested()` and `@Type()` too, which says their class: the contract takes the shape of the items from it.
- The values a field chooses from are in [constants.ts](src/constants.ts), once: the decorator checks them, and the
  field's type is made of them. They are the api's own, and the contract test fails when the two differ. Only the fields
  of a query string write their type out, for the reason [recipe-filters.dto.ts](src/recipe-filters.dto.ts) gives.
- ESLint checks it with the same rules as the api, from [eslint.base.js](../eslint.base.js).

The golden examples are [health.dto.ts](src/health.dto.ts), [recipe.dto.ts](src/recipe.dto.ts) for one that holds
others, and [recipe-filters.dto.ts](src/recipe-filters.dto.ts) for a query string.

## Build

```bash
npm run build -w dto
```

It compiles `src` into `dist` with declarations. The api and the client read `dist`, through the package name `dto`
(`"dto": "file:../dto"`, since a public package named `dto` exists on npm). The api's `npm test` and `npm run typecheck`
rebuild it first, only when something changed (`tsc -b`).
