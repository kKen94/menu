import { join } from 'node:path';

// The folders finalize-api.mjs works on.

/** The SDK orval generates. */
export const GENERATED_DIR = join(import.meta.dirname, '..', 'src', 'app', 'api', 'generated');

/** The types in it, one per file. */
export const MODEL_DIR = join(GENERATED_DIR, 'model');

/** The types the api and the client share. */
export const DTO_SRC = join(import.meta.dirname, '..', '..', 'dto', 'src');
