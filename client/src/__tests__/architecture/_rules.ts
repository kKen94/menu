// What the architecture specs hold the code to: tables, each read by the spec that checks it. Not a *.spec.ts file, so
// Vitest does not run it.

/**
 * Which modules each module may import (docs/architecture.md, "The client modules"): the pages and the pieces read the
 * facades, the facades call the SDK, and nothing goes back up. A module not in this table is not allowed to exist. The
 * models and the constants import types alone (`import type`), which load nothing at run time.
 */
export const MAY_IMPORT: Record<string, readonly string[]> = {
  app: ['views', 'utils', 'services', 'interceptors', 'helpers', 'models', 'constants'],
  views: ['utils', 'services', 'helpers', 'models', 'constants'],
  utils: ['services', 'helpers', 'models', 'constants'],
  services: ['api', 'helpers', 'models', 'constants'],
  interceptors: ['helpers', 'models', 'constants'],
  helpers: ['models', 'constants'],
  models: ['constants'],
  constants: ['models'],
  api: [],
};

/** The modules whose imports are types alone: a model describes data, a constant is a fixed value. */
export const TYPES_ONLY: readonly string[] = ['models', 'constants'];

/** The modules the skeleton already has: a rule about one of them that walks nothing fails instead of passing. */
export const MODULES_NOW = ['app', 'views', 'utils', 'services', 'interceptors', 'helpers', 'models', 'constants'];

/** Libraries that belong to a few modules only, so the pages never reach the network or the browser's machinery. */
export const PACKAGE_RULES: readonly { specifiers: RegExp; label: string; modules: readonly string[] }[] = [
  { specifiers: /^@angular\/common\/http(\/|$)/, label: "Angular's HTTP client", modules: ['interceptors', 'app'] },
  { specifiers: /^@angular\/service-worker(\/|$)/, label: 'the service worker', modules: ['services', 'app'] },
  { specifiers: /^dto$/, label: 'the dto package', modules: ['models', 'interceptors'] },
];

/** The suffix of the files in each folder of src/app/, so a file's name says what kind of file it is. */
export const SUFFIXES: Record<string, RegExp> = {
  helpers: /\.helper\.ts$/,
  interceptors: /\.interceptor\.ts$/,
  models: /\.(model|type|enum)\.ts$/,
  services: /\.service\.ts$/,
};

/** The folders whose naming the rules do not cover: the SDK is orval's, the components have rules of their own. */
export const OTHER_FOLDERS = ['api', 'components'];

/** The two kinds of component: the pages (views) and the reused pieces (utils). */
export const COMPONENT_KINDS = ['views', 'utils'];

/** The modules whose files may be classes: the components, the facades, the shell; and the models, for errors. */
export const CLASS_MODULES: readonly string[] = ['models', 'views', 'utils', 'services', 'app'];

/**
 * The files that hold one unit each, known by their suffix. A unit file holds its unit alone: a utility function goes
 * in helpers/, a fixed value in constants.ts, a type in models/ (docs/architecture.md).
 */
export const UNITS: readonly { suffix: string; kind: string; shape: 'class' | 'function' }[] = [
  { suffix: '.component.ts', kind: 'component', shape: 'class' },
  { suffix: '.service.ts', kind: 'service', shape: 'class' },
  { suffix: '.interceptor.ts', kind: 'interceptor', shape: 'function' },
];
