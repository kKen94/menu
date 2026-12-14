/**
 * How long Postgres lets one statement run before cancelling it, so a stuck query cannot hold a connection forever. It
 * holds for the migrations too, which on this app's tables take milliseconds.
 */
const STATEMENT_TIMEOUT_MS = 15_000;

/**
 * The api's fixed values: the same in every environment, so they are not configuration (that is in configs/). Every
 * fixed value is here, even one that a single file reads, so each file holds one kind of thing: the architecture spec
 * fails on a fixed value declared anywhere else.
 */
export const CONSTANTS = {
  /** Every HTTP route starts here; `/mcp` and the client's pages are outside it. */
  API_PREFIX: '/api',
  /** The path ADR 0006 gives the MCP server, still to be written: the client's pages never answer under it. */
  MCP_PATH: '/mcp',
  /** How the api serves the client's build (middlewares/client.middleware.ts). */
  CLIENT_FILES: {
    /** The page a navigation to any client route gets: the Angular router takes it from there. */
    INDEX: '/index.html',
    /**
     * The files the client's build names after their content (`outputHashing`): the scripts (`main-2FLNKUW7.js`,
     * `chunk-BwYTH-US.js`), the global styles and what they load from `media/`, such as the fonts. New content gets a
     * new name, so a browser may keep them without asking again. The hash is 8 characters or more, of base64url
     * (letters of both cases, digits, `-` and `_`). Every other file, such as those copied from `public/`, keeps its
     * name from one version to the next.
     */
    HASHED_PATH: /^\/(?:(?:main|polyfills|styles|chunk)-[\w-]{8,}\.(?:css|js)|media\/[^/]+-[\w-]{8,}\.\w+)$/,
    /** For a hashed file: kept for a year, never asked for again. */
    CACHE_IMMUTABLE: 'public, max-age=31536000, immutable',
    /**
     * For every other file (index.html, the service worker and its ngsw.json, the manifest, the icons): the browser
     * asks each time whether it changed, and the ETag lets the answer be a 304 without a body. A release reaches the
     * service worker this way.
     */
    CACHE_REVALIDATE: 'no-cache',
    /** The types of the files the client's build writes. Any other file is sent as bytes, with a warning at start. */
    CONTENT_TYPES: {
      '.css': 'text/css; charset=utf-8',
      '.html': 'text/html; charset=utf-8',
      '.ico': 'image/x-icon',
      '.js': 'text/javascript; charset=utf-8',
      '.json': 'application/json; charset=utf-8',
      '.png': 'image/png',
      '.svg': 'image/svg+xml',
      '.txt': 'text/plain; charset=utf-8',
      '.webmanifest': 'application/manifest+json; charset=utf-8',
      '.woff2': 'font/woff2',
    } as Readonly<Record<string, string>>,
    /** The type of a file whose extension is not above. */
    UNKNOWN_TYPE: 'application/octet-stream',
  },
  /**
   * The cache rule of every error answer: never kept, by the browser, the service worker or a cache on the way, so a 404
   * for a file the next release adds, or a 503 while the database restarts, does not outlive the moment.
   */
  ERROR_CACHE_CONTROL: 'no-store',
  /** The header that carries a request's id: read from the caller when it is well formed, always sent back. */
  REQUEST_ID_HEADER: 'X-Request-Id',
  /** A caller's request id is kept only when it looks like one: 8 to 64 letters, digits and dashes. */
  REQUEST_ID_PATTERN: /^[A-Za-z0-9-]{8,64}$/,
  /** How long a shutdown waits for the open requests: less than the 10 seconds Docker waits before killing. */
  SHUTDOWN_TIMEOUT_MS: 8_000,
  /** The pool of connections to Postgres. */
  DATABASE: {
    /** At most this many open connections: one person uses the app, and Postgres reserves memory for each connection. */
    POOL_SIZE: 5,
    /** How long a query waits for a free connection, or for a new one to open, before it fails. pg's default is forever. */
    CONNECT_TIMEOUT_MS: 5_000,
    /** How long Postgres lets one statement run before cancelling it: see above. */
    STATEMENT_TIMEOUT_MS,
    /**
     * How long the api waits for Postgres to answer a query. One second more than the statement timeout, so Postgres
     * normally cancels first, with an error that says why; this one ends the wait when Postgres cannot answer at all, as
     * when its container is paused, where a query would otherwise wait forever.
     */
    QUERY_TIMEOUT_MS: STATEMENT_TIMEOUT_MS + 1_000,
  },
  /** The environments the api runs in, which `NODE_ENV` names. */
  NODE_ENVIRONMENTS: ['development', 'test', 'production'],
  /** The levels the logger knows (winston's), from the most to the least severe. */
  LOG_LEVELS: ['error', 'warn', 'info', 'http', 'verbose', 'debug', 'silly'],
  /** How far the log follows causes of causes: Drizzle wraps the driver's error, which can wrap a socket's. */
  CAUSE_DEPTH: 5,
  /** The methods an OpenAPI path holds its operations under, as the specification lists them. */
  OPENAPI_METHODS: ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'],
  /** Where a `$ref` of the contract finds the schema of a dto class: under the class's name. */
  OPENAPI_SCHEMAS: '#/components/schemas/',
  /**
   * The tags that group the contract's operations, one per controller, with what its routes are about.
   * routing-controllers-openapi tags each operation with its controller's name, without `Controller`: Spectral fails on
   * an operation whose tag is not here, and the contract test on a tag here that no operation uses.
   */
  OPENAPI_TAGS: [{ name: 'Health', description: 'The api’s own state: whether it and its database are up.' }],
} as const;
