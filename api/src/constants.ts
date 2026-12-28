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
  /**
   * Where a site keeps its metadata (RFC 8615), which is never a page of the client: a client that looks there for an
   * OAuth login, as Claude does after a 401 from the MCP server, gets the api's 404 from the app, never its page.
   */
  WELL_KNOWN_PREFIX: '/.well-known',
  /** The header that says which release answers: the app starts again when it is not the page's own (ADR 0023). */
  RELEASE_HEADER: 'X-Release',
  /** The MCP server, Claude's way in (ADR 0006 and 0007). */
  MCP: {
    /** Its path, outside the api's prefix: the client's pages never answer under it. */
    PATH: '/mcp',
    /** The name the server gives itself to Claude, beside the running version. */
    SERVER_NAME: 'menu',
    /** The token the callers send in `Authorization: Bearer <token>`, never in the URL, which ends up in logs. */
    TOKEN: {
      /** The shortest token the api takes: `openssl rand -hex 32` gives 64 characters. */
      MIN_LENGTH: 32,
      /** The characters a bearer token may have (RFC 6750, `b64token`). */
      PATTERN: /^[\w.~+/-]+=*$/,
      /** An `Authorization` header that carries a bearer token: the scheme's case does not count (RFC 9110). */
      HEADER: /^bearer +(\S+)$/i,
      /** The line breaks at the end of the token's file, which are not part of the token: `openssl … > file` adds one. */
      FILE_LINE_BREAKS: /[\r\n]+$/,
      /** The challenge a 401 carries, as RFC 9110 asks: the token goes in this scheme. */
      CHALLENGE: 'Bearer',
    },
    /** The largest request body the server reads: 1 MiB, the limit of the api's JSON bodies too. A larger one is a 413. */
    MAX_BODY_BYTES: 1_048_576,
    /**
     * The cache rule of every answer: each one answers a single call, so no cache keeps it, and no proxy changes it,
     * since one that compresses a stream of events holds them back.
     */
    CACHE_CONTROL: 'no-store, no-transform',
    /** A whole number, zero or more, when it comes as text. */
    WHOLE_NUMBER: /^\d+$/,
    /** What a tool's error adds to its message, so Claude knows whether calling again can help. */
    ERROR_HINTS: {
      /** The call was refused, a 4xx: the same arguments get the same answer. */
      REQUEST: 'Change the arguments before calling the tool again.',
      /** The server failed, a 5xx: it can pass. */
      SERVER: 'The failure is on the server’s side: try again in a minute.',
    },
  },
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
   * The cache rule of every error answer and of the api's data: never kept, by the browser, the service worker or a
   * cache on the way. So a 404 for a file the next release adds, or a 503 while the database restarts, does not outlive
   * the moment, and a recipe Claude has just written shows on the next reading (M4).
   */
  CACHE_NEVER: 'no-store',
  /**
   * What Koa and the router leave when nothing answers a request: a 404 for the path, a 405 for its method, a 501 for a
   * method no route uses. For the caller they are one thing: it does not exist.
   */
  UNANSWERED_STATUSES: [404, 405, 501],
  /** The header that carries a request's id: read from the caller when it is well formed, always sent back. */
  REQUEST_ID_HEADER: 'X-Request-Id',
  /** A caller's request id is kept only when it looks like one: 8 to 64 letters, digits and dashes. */
  REQUEST_ID_PATTERN: /^[A-Za-z0-9-]{8,64}$/,
  /** How long a shutdown waits for the open requests: less than the 10 seconds Docker waits before killing. */
  SHUTDOWN_TIMEOUT_MS: 8_000,
  /**
   * What the fields of a recipe may hold (R1, R2): the values some of them choose from, which the database's enums and
   * the MCP tools' schemas are made of, and the limits of the numbers, which the tools' schemas show and the services
   * check (helpers/recipe-rules.helper.ts).
   */
  RECIPE: {
    /** A recipe's id (ADR 0016): lower-case words joined by dashes, such as `cacio-e-pepe`. */
    ID: { PATTERN: /^[a-z0-9]+(?:-[a-z0-9]+)*$/, MAX_LENGTH: 80 },
    /** What a recipe trains: the hands, with a technique; the palate; the head, with something to know; imagination. */
    STIMULI: ['hands', 'palate', 'head', 'imagination'],
    /** The tracks a recipe can be a step of. */
    TRACKS: ['tradition', 'fish', 'east_asian'],
    /** Who a recipe is for. */
    AUDIENCES: ['solo', 'for_two'],
    /** Where an ingredient comes from: a part of the supermarket, another shop, the cupboard, or nowhere, like water. */
    AISLES: ['produce', 'dairy_and_eggs', 'shelf', 'meat_and_fish', 'asian_shop', 'at_home', 'not_bought'],
    /** The units of a quantity; `piece` counts whole things, such as eggs. */
    UNITS: [
      'g',
      'ml',
      'tablespoon',
      'teaspoon',
      'pinch',
      'handful',
      'piece',
      'clove',
      'stalk',
      'slice',
      'leaf',
      'sprig',
      'bunch',
      'fillet',
      'can',
      'small_can',
      'jar',
      'sachet',
      'cube',
      'glass',
      'small_glass',
      'ladle',
      'portion',
    ],
    /** What a step asks for: to do something, or to taste and decide (R2). */
    STEP_KINDS: ['cook', 'taste'],
    /** Whether a recipe was ever made (R3): it was, once it has an outcome (ADR 0020). */
    STATUSES: ['to_try', 'made'],
    /** The protein foods the CREA guidelines give a weekly frequency for (S3). */
    PROTEIN_FOODS: ['legumes', 'fish', 'preserved_fish', 'white_meat', 'red_meat', 'eggs', 'cheese'],
    /** The fields that hold words, of a recipe, of what it is made of and of a search: when there are some, not blank. */
    WORDS: {
      RECIPE: ['title', 'subtitle', 'cuisine', 'timeNote', 'lesson'],
      INGREDIENT: ['name', 'namePlural', 'amountText', 'buyAs', 'note'],
      STEP: ['section', 'text', 'cue'],
      FILTERS: ['words', 'cuisine', 'tag', 'ingredient'],
    },
    /** Its lists of words, of which none is blank. */
    LISTS_OF_WORDS: ['tags', 'searchWords', 'equipment'],
    /** Its lists where nothing comes twice. */
    LISTS_WITHOUT_REPEATS: ['tags', 'searchWords', 'stimuli', 'equipment'],
    SERVINGS: { MIN: 1, MAX: 20 },
    /** The grams of protein one serving gives (ADR 0026): more than these are the ones of the whole recipe. */
    PROTEIN_GRAMS: { MIN: 0, MAX: 200 },
    /** Up to three days, for a dough that rises. */
    TOTAL_MINUTES: { MIN: 1, MAX: 4_320 },
    /** The levels of an induction hob. */
    HEAT_LEVEL: { MIN: 1, MAX: 9 },
    /** Up to three days, like the whole recipe. */
    DURATION_SECONDS: { MIN: 1, MAX: 259_200 },
    /** How many recipes a search gives back to Claude, who pays for what it reads; the app's list has no limit. */
    SEARCH_LIMIT: { MIN: 1, MAX: 50, DEFAULT: 20 },
    /** How many search words a recipe has: with too few no question finds it, with too many every question does. */
    SEARCH_WORDS: { MIN: 8, MAX: 25 },
    /** How the search puts the recipes in order (R4, ADR 0021). The numbers come from a test on the real recipes. */
    SEARCH: {
      /** The longest question, in characters: every word of it is compared with every word of the book. */
      MAX_LENGTH: 200,
      /** The language of the recipes, for Postgres's text search. */
      LANGUAGE: 'italian',
      /** Its dictionary that takes the endings off the words, so that "zucche" finds "zucca". */
      DICTIONARY: 'italian_stem',
      /** Two words that differ only in these last letters are one: the dictionary takes "vegano" for a verb. */
      LAST_LETTERS: 'aeio',
      /** How much a word counts, by where the recipe has it: in its name, in its search words, or anywhere else. */
      WEIGHTS: { NAME: 1.3, SEARCH_WORDS: 1, REST: 0.8 },
      /** How many times closer a recipe is when it has the whole question as it is written, such as "carne bianca". */
      WHOLE_PHRASE: 1.5,
      /** From how alike two words are, from 0 to 1, one is taken for the other written with a mistake (pg_trgm). */
      TYPO_LIKENESS: 0.5,
      /** How close a recipe has to be to be found, against the closest one: half as much. */
      CLOSE_ENOUGH: 0.5,
    },
  },
  /** The shopping list (ADR 0018). */
  SHOPPING: {
    /**
     * What a line waits for: a look in the cupboard, when the recipe takes something that is usually at home; to be
     * bought; or nothing, once it is taken.
     */
    STATUSES: ['to_check', 'to_buy', 'taken'],
    /** The fields of a line that hold words: when there are some, not blank. */
    WORDS: ['name', 'amountText', 'note'],
  },
  /** How a recipe turned out (E1, ADR 0020). */
  OUTCOME: {
    /** Good as it is, all right, or to do again in another way. */
    RATINGS: ['good', 'ok', 'redo'],
  },
  /** The weekly plan (S1, S2, S3). */
  PLAN: {
    /** The meals of a day, in its order. */
    MEALS: ['lunch', 'dinner'],
    /** How many days one reading of the plan gives: a week. */
    DAYS: 7,
    /** How a day is written (ADR 0014). From the year 2000 to 2999, so no day is out of what Postgres can keep. */
    DAY_PATTERN: /^2\d{3}-\d{2}-\d{2}$/,
    /**
     * How many portions a week one person should get of each protein food (S3): table 9.1 of the CREA guidelines of
     * 2018, for an adult who eats about 2,000 kcal a day.
     */
    WEEKLY_PORTIONS: {
      legumes: 3,
      fish: 2,
      preserved_fish: 1,
      white_meat: 2,
      red_meat: 1,
      eggs: 3,
      cheese: 3,
    },
  },
  /** The alarms of the timers (C3, ADR 0022). */
  ALARM: {
    /** The id the app gives a timer: a UUID, as `crypto.randomUUID()` writes it. */
    ID_PATTERN: /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/,
    /** In how many seconds one can ring: a step takes up to three days, and a timer can be made longer. */
    SECONDS: { MIN: 1, MAX: 604_800 },
    /** How long the words of its notification can be: a phone shows no more than this. */
    MAX_LENGTH: { TITLE: 100, BODY: 300, PATH: 200 },
    /** A site, whichever it is, to tell whether the page a notification opens stays on it: this one cannot exist. */
    ANY_SITE: 'https://menu.invalid',
    /** One the server could not ring in time, because it was off, still rings if it is not later than this: an hour. */
    MAX_LATENESS_MS: 3_600_000,
    /** When the database does not answer, an alarm tries again after this. */
    RETRY_MS: 5_000,
  },
  /** The notifications the api sends to phones and computers (Web Push, ADR 0022). */
  PUSH: {
    /** The push services of the browsers: Apple's, Google's, Mozilla's, Microsoft's. The api writes to no other host. */
    SERVICES: ['push.apple.com', 'fcm.googleapis.com', 'push.services.mozilla.com', 'notify.windows.com'],
    /** How many bytes the keys of a device are: a point of the curve, not compressed, and a secret. */
    KEY_BYTES: { P256DH: 65, AUTH: 16 },
    /** The curve of every key (RFC 8291 and 8292), as Node's crypto and as JSON Web Keys call it. */
    CURVE: { NODE: 'prime256v1', JWK: 'P-256' },
    /** How many bytes a coordinate of a point of that curve is. */
    COORDINATE_BYTES: 32,
    /** How a message is encrypted (RFC 8188): the name of the coding, its sizes in bytes, the end of the last record. */
    ENCRYPTION: { CODING: 'aes128gcm', SALT: 16, SECRET: 32, KEY: 16, NONCE: 12, RECORD: 4_096, LAST_RECORD: 2 },
    /** For how long the token that says who sends a message is good: a push service takes a day at most. */
    TOKEN_HOURS: 12,
    /** How long the push service keeps a message for a phone it cannot reach: an hour, as an alarm can be late. */
    TTL_SECONDS: 3_600,
    /** How long the api waits for a push service to answer. */
    TIMEOUT_MS: 5_000,
    /** How long it waits before each new try, when a message does not get through. */
    RETRY_WAITS_MS: [1_000, 5_000, 15_000],
    /** What makes a message one that Safari shows by itself, without the app's service worker (Declarative Web Push). */
    DECLARATIVE: 8030,
  },
  /** Home Assistant, which can show the timers on a phone and ring when they end (C3, ADR 0024). */
  HOME: {
    /** What it can make of a timer: there is none to tell, it has it, or it has not said so in time. */
    ANSWERS: ['not_connected', 'taken', 'no_answer'],
    /** The path of a webhook of it, as its own pages write it. */
    WEBHOOK_PATH: /^\/api\/webhook\/[\w-]+$/,
    /** How long the address of a webhook can be. */
    WEBHOOK_MAX_LENGTH: 300,
    /** What one looks like, for whoever has written another thing. */
    WEBHOOK_EXAMPLE: 'http://192.0.2.10:8123/api/webhook/a-secret-name',
    /** How long the api waits for its receipt, from when it begins to tell it something. */
    PATIENCE_MS: 5_000,
  },
  /** The plan's days are Rome's, wherever the server is (ADR 0014). */
  TIME_ZONE: 'Europe/Rome',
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
  OPENAPI_TAGS: [
    { name: 'Alarm', description: 'The alarms of the timers: the notifications that go out when one ends.' },
    { name: 'Health', description: 'The api’s own state: whether it and its database are up.' },
    { name: 'Home', description: 'Home Assistant, when there is one: it can show the timers, and ring when they end.' },
    { name: 'Outcome', description: 'How a recipe turned out, each day it was made.' },
    { name: 'Plan', description: 'The weekly plan: what there is for each lunch and each dinner, and for how many.' },
    { name: 'Push', description: 'The phones and the computers that want the notifications.' },
    { name: 'Recipe', description: 'The recipes: the list with its filters, and each one whole.' },
    { name: 'Shopping', description: 'The shopping list: what there is to buy, and what is already taken.' },
  ],
} as const;
