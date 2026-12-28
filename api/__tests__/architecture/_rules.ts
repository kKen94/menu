// What the architecture specs hold the code to: tables and patterns, each read by the spec that checks it. Not a
// *.spec.ts file, so Vitest does not run it.

/**
 * Which modules each module may import (docs/architecture.md, "Modules"): a request goes down, never up, so a lower
 * module can be tested without the ones above it. A module not in this table is not allowed to exist. The models import
 * types alone (`import type`), which load nothing at run time: from the modules in their row, and from any library.
 */
export const MAY_IMPORT: Record<string, readonly string[]> = {
  app: ['routing', 'mcp', 'middlewares', 'models', 'constants'],
  server: ['app', 'configs', 'db', 'deps', 'helpers', 'services', 'constants'],
  openapi: ['routing', 'helpers', 'models', 'constants'],
  routing: ['controllers', 'constants'],
  controllers: ['services', 'mappers', 'constants'],
  mcp: ['services', 'schemas', 'mappers', 'models', 'constants'],
  schemas: ['helpers', 'constants'],
  middlewares: ['helpers', 'configs', 'models', 'constants'],
  services: ['repositories', 'integrations', 'helpers', 'models', 'constants', 'deps'],
  repositories: ['db', 'models', 'constants', 'deps'],
  integrations: ['helpers', 'models', 'constants', 'deps'],
  mappers: ['models', 'constants'],
  helpers: ['models', 'constants'],
  deps: ['models'],
  models: ['constants', 'db'],
  configs: ['schemas', 'models', 'constants'],
  db: ['models', 'constants'],
  constants: [],
};

/** The modules the skeleton already has: a rule about one of them that walks nothing fails instead of passing. */
export const MODULES_NOW = [
  'app',
  'server',
  'openapi',
  'routing',
  'deps',
  'constants',
  'configs',
  'controllers',
  'db',
  'helpers',
  'integrations',
  'mappers',
  'mcp',
  'middlewares',
  'models',
  'repositories',
  'schemas',
  'services',
];

/** Libraries that belong to a few modules only, so swapping one later touches those modules and nothing else. */
export const PACKAGE_RULES: readonly { packages: RegExp; label: string; modules: readonly string[] }[] = [
  {
    packages: /^(koa|koa-[\w-]+|@koa\/[\w-]+|routing-controllers)$/,
    label: 'Koa and routing-controllers',
    modules: ['controllers', 'middlewares', 'routing', 'app', 'server', 'openapi'],
  },
  {
    packages: /^routing-controllers-openapi$/,
    label: 'routing-controllers-openapi',
    modules: ['controllers', 'openapi'],
  },
  { packages: /^class-validator-jsonschema$/, label: 'class-validator-jsonschema', modules: ['openapi'] },
  {
    packages: /^@modelcontextprotocol\/[\w-]+$/,
    label: 'the MCP SDK',
    modules: ['mcp', 'middlewares', 'app'],
  },
  {
    packages: /^(drizzle-orm|drizzle-kit|pg|pg-[\w-]+)$/,
    label: 'Drizzle and the Postgres driver',
    modules: ['repositories', 'db', 'deps', 'server'],
  },
  { packages: /^dto$/, label: 'the dto package', modules: ['controllers', 'mcp', 'mappers', 'openapi'] },
  { packages: /^zod$/, label: 'Zod', modules: ['schemas', 'mcp', 'configs'] },
  { packages: /^(winston|logform|triple-beam)$/, label: 'winston', modules: ['helpers'] },
];

/** The suffix of the files in each folder of src/, so a file's name says what kind of file it is. */
export const SUFFIXES: Record<string, RegExp> = {
  configs: /\.config\.ts$/,
  controllers: /\.controller\.ts$/,
  db: /\.db\.ts$/,
  helpers: /\.helper\.ts$/,
  integrations: /\.integration\.ts$/,
  mappers: /\.mapper\.ts$/,
  mcp: /\.tool\.ts$/,
  middlewares: /\.middleware\.ts$/,
  models: /\.model\.ts$/,
  repositories: /\.repository\.ts$/,
  schemas: /\.schema\.ts$/,
  services: /\.service\.ts$/,
};

/** The modules whose files are classes: controllers, MCP tools, services, repositories, integrations. Models may too. */
export const CLASS_MODULES: readonly string[] = [
  'models',
  'controllers',
  'mcp',
  'services',
  'repositories',
  'integrations',
];

/**
 * The files that hold one unit each, known by their suffix. A unit file holds its unit alone: a utility function goes in
 * helpers/, a fixed value in constants.ts, a type in models/ (docs/architecture.md). An MCP tool, a service, a
 * repository or an integration also exports the one instance the api uses.
 */
export const UNITS: readonly { suffix: string; kind: string; shape: 'class' | 'function'; instance: boolean }[] = [
  { suffix: '.controller.ts', kind: 'controller', shape: 'class', instance: false },
  { suffix: '.tool.ts', kind: 'MCP tool', shape: 'class', instance: true },
  { suffix: '.service.ts', kind: 'service', shape: 'class', instance: true },
  { suffix: '.repository.ts', kind: 'repository', shape: 'class', instance: true },
  { suffix: '.integration.ts', kind: 'integration', shape: 'class', instance: true },
  { suffix: '.middleware.ts', kind: 'middleware', shape: 'function', instance: false },
];

/** The file that starts the api: the function that runs the start is its own. */
export const ENTRY_FILE = 'server.ts';

/** An image pinned by digest: `name:tag@sha256:<64 hex>`. */
export const PINNED_IMAGE = /^[\w./-]+:[\w.-]+@sha256:[0-9a-f]{64}$/;

/** A compose variable that must be set, such as the release's image: whoever sets it pins it. */
export const REQUIRED_VARIABLE = /^\$\{[A-Z_]+:\?[^}]+\}$/;

/** An action pinned by commit, with its version in a comment: `owner/repo@<40 hex> # v1.2.3`. */
export const PINNED_ACTION = /^[\w.-]+\/[\w./-]+@[0-9a-f]{40} # v\d+\.\d+\.\d+$/;

/** A link with a scheme (`https:`, `mailto:`) or protocol-relative: a web link, which the check does not follow. */
export const WEB_LINK = /^(?:[a-z][a-z\d+.-]*:|\/\/)/i;

/** The code people write, by the end of the file's name: git lists it, and ignores what a tool generates. */
export const CODE_FILE = /\.(?:ts|js|mjs)$/;

/** The code of the app: there a fixed value is with the constants alone, so there is one place to look for it. */
export const APP_CODE = /^(?:api\/src|client\/src\/app|dto\/src)\//;

/** That place, one for each package. */
export const CONSTANTS_FILE = /^(?:(?:api|dto)\/src|client\/src\/app)\/constants\.ts$/;

/** The files where a variable may stand beside the code, each with its reason. */
export const VARIABLES_BESIDE_CODE: Readonly<Record<string, string>> = {
  'api/src/deps.ts': 'a state, not a constant: what the entry point bound, which only its two functions touch',
  'client/public/service-worker.js': 'the browser runs it alone and as it is, so it has no other file to read from',
};
