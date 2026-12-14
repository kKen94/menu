# dto

The classes the api and the client exchange: what a route receives and what it answers. The api validates them with
class-validator, and the client uses the same classes, so the two cannot disagree about a field.

## Rules

- A dto file imports only its own package's files and class-validator: nothing from the server or from a browser. An
  architecture spec in the api checks it.
- One class per file, named `*.dto.ts`, exported from [src/index.ts](src/index.ts).
- Each field has its validation decorator and a short comment saying what it holds.
- ESLint checks it with the same rules as the api, from [eslint.base.js](../eslint.base.js).

The golden example is [health.dto.ts](src/health.dto.ts).

## Build

```bash
npm run build -w dto
```

It compiles `src` into `dist` with declarations. The api and the client read `dist`, through the package name `dto`
(`"dto": "file:../dto"`, since a public package named `dto` exists on npm). The api's `npm test` and `npm run typecheck`
rebuild it first, only when something changed (`tsc -b`).
