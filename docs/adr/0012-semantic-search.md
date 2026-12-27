# 0012. Semantic search

- **Status:** superseded by [0021](0021-search-words.md), 2026-12-27; accepted, 2026-12-14
- **Criteria:** R3, R4

## Context

For criterion R4, "something light with fish" must find spaghetti alle vongole, even if their text does not contain
those words. The constraints: no paid services, data that stays on the server, a server that must weigh little at rest.
There are dozens of recipes, a few hundred at most, and they are written rarely.

## Options

1. **The model inside the api,** with Transformers.js (`@huggingface/transformers` 4.3) on ONNX Runtime. It loads at the
   first search and unloads after a while of inactivity; a recipe's vector is computed when the recipe is saved.
2. **A separate container for the vectors,** for example Ollama with an embedding model. One more service, always on.
3. **Only Postgres text search,** in Italian, ignoring accents and with trigrams. No model, but it does not find by
   meaning.
4. **An external API for the vectors.** Ruled out: it costs money, and the data would leave the server.

## Decision

Option 1, together with option 3: text search finds exact names and ingredients, the model finds by meaning, and the two
results are merged. The model is chosen when the feature is built, with a test on the real recipes, between two small
multilingual models with 384-dimension vectors: `paraphrase-multilingual-MiniLM-L12-v2` and `multilingual-e5-small`.

## Consequences

- The model sits inside the image, so startup downloads nothing; the image grows by the model's size, to be measured.
- ONNX Runtime needs an image with glibc: Debian slim, not Alpine ([0009](0009-base-versions.md)).
- The model name is saved next to every vector: changing the model means recomputing all the vectors, with a dedicated
  migration.
- Only the integrations module loads the model ([architecture](../architecture.md)).
