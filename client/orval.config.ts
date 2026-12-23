import { defineConfig } from 'orval';

/**
 * Generates the client's SDK from the approved contract, api/openapi.json (ADR 0003): one Angular service per tag, which
 * scripts/finalize-api.mjs renames to `<Tag>Controller`, and one file per schema. The output is ignored by git and is
 * written again before every start, build, type check and test run.
 */
export default defineConfig({
  menu: {
    input: { target: '../api/openapi.json' },
    output: {
      mode: 'tags-split',
      target: 'src/app/api/generated',
      schemas: 'src/app/api/generated/model',
      client: 'angular',
      clean: true,
      indexFiles: true,
      // An id comes from the page's address, which anybody can write: without this, `../health` would ask another route.
      urlEncodeParameters: true,
      override: {
        // The operation id names the controller and the method, `HealthController.get`: the method keeps the method's.
        operationName: operation => {
          const id = operation.operationId ?? '';
          return id.slice(id.lastIndexOf('.') + 1);
        },
      },
    },
  },
});
