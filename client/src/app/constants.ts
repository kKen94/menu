import type {
  Aisle,
  Alarm,
  Audience,
  FilterRow,
  HomeAnswer,
  LoadProblem,
  Meal,
  Measure,
  NavLink,
  ProteinFood,
  Rating,
  ShoppingStatus,
  Stimulus,
  ThemeOption,
  Track,
  Unit,
} from '@models';

/**
 * The client's fixed values: the same on every device. Every fixed value is here, even one that a single file reads, so
 * each file holds one kind of thing: the architecture spec fails on a fixed value declared anywhere else.
 */
export const CONSTANTS = {
  /** Where the chosen theme is saved in the browser; public/theme.js reads the same key before the first paint. */
  THEME_STORAGE_KEY: 'menu.theme',
  /** Where the browser keeps how far the cooking of each recipe is. */
  COOKING_STORAGE_KEY: 'menu.cooking',
  /** For how long after the last change: a recipe cooked again tomorrow starts from its first step. */
  COOKING_KEPT_HOURS: 12,
  /** Where the browser keeps the shopping list, with the ticks still to send. */
  SHOPPING_STORAGE_KEY: 'menu.shopping',
  /** How long the shopping list waits for an answer, in milliseconds: in a shop the signal can be there and not work. */
  SHOPPING_TIMEOUT_MS: 10_000,
  /** Where the browser keeps the timers. */
  TIMERS_STORAGE_KEY: 'menu.timers',
  /** The timers of the steps (C2). */
  TIMER: {
    /** How often the time left is worked out, in milliseconds: often enough for every second to show. */
    TICK_MS: 250,
    /** What «+1» adds, in milliseconds: a minute. */
    EXTRA_MS: 60_000,
    /** For how long one that has ended rings when nobody stops it, in milliseconds: five minutes. */
    RINGING_MS: 300_000,
    /** For how long one that has ended, or is paused, stays when nobody touches it. */
    KEPT_HOURS: 12,
    /** How many letters of its step a timer is named after, at most. */
    LABEL_LENGTH: 60,
  },
  /** The sound of a timer that has ended (C3). */
  CHIME: {
    /** Its notes: the frequency of each, in hertz, and when it starts, in seconds. */
    NOTES: [
      [880, 0],
      [660, 0.22],
      [880, 0.44],
    ] satisfies readonly (readonly [frequency: number, start: number])[],
    /** How long each note takes to fade, in seconds: a short one is lost in the noise of a kitchen. */
    NOTE_SECONDS: 0.5,
    /** How long it takes to come in: at once, it would click. */
    ATTACK_SECONDS: 0.02,
    /** How loud it is, of 1. */
    VOLUME: 0.6,
    /** A silence the ear cannot tell from nothing, which a volume that fades has to stop at. */
    SILENCE: 0.0001,
    /** How often it comes back, in milliseconds. */
    EVERY_MS: 2_000,
  },
  /** Where the browser keeps that the screen is to stay on with a recipe open; nothing while it is not. */
  SCREEN_STORAGE_KEY: 'menu.screen',
  /** When the app asks again for the screen to stay on: at a press, and when it comes back in front. */
  SCREEN_MOMENTS: ['click', 'visibilitychange'],
  /** The timers of the iPhone's own Clock, which a shortcut starts (C6, ADR 0029). */
  PHONE_TIMER: {
    /** Where the browser keeps that the timers of the steps start there too; nothing while they do not. */
    STORAGE_KEY: 'menu.phone-timer',
    /** What the shortcut is called, and what the text it is given begins with. */
    SHORTCUT: 'Timer di Menu',
    /** How the shortcut is made, step by step. */
    GUIDE_URL: 'https://github.com/kKen94/menu/blob/main/docs/iphone-timer.md',
    /** How long the trial lasts: enough to see it, and to hear it soon. */
    TRIAL_SECONDS: 15,
  },
  /** Where the browser keeps what Home Assistant made of the last timer. */
  HOME_STORAGE_KEY: 'menu.home',
  /** What Home Assistant can make of a timer, to tell the answer the browser kept from anything else. */
  HOME_ANSWERS: ['not_connected', 'taken', 'no_answer'] satisfies readonly HomeAnswer[],
  /** How Home Assistant is connected, step by step. */
  HOME_GUIDE_URL: 'https://github.com/kKen94/menu/blob/main/docs/home-assistant.md',
  /** Where the browser keeps when the alarms of the api ring, as far as the app knows. */
  ALARMS_STORAGE_KEY: 'menu.alarms',
  /** The alarms the api rings when a timer ends (ADR 0022). */
  ALARM: {
    /** What the notification says first. */
    TITLE: 'Timer finito',
    /** How long that can be, and what a timer is called while it runs: the api's own limit. */
    TITLE_LENGTH: 100,
    /** How long the rest of it can be: the api's own limit. */
    BODY_LENGTH: 300,
    /** The trial, which rings soon, for the person to see what the phone does. */
    TRIAL: {
      seconds: 15,
      title: 'La prova è riuscita',
      body: 'I timer suonano così.',
      path: '/impostazioni',
      runningTitle: 'Timer di prova',
      runningBody: 'Blocca il telefono e aspetta',
    } satisfies Alarm,
    /** How long the app waits for the api, in milliseconds. */
    TIMEOUT_MS: 10_000,
    /** When something does not get through, the app tries again after this, in milliseconds. */
    RETRY_MS: 10_000,
  },
  /** The word in an address that has the service worker leave it to the server, the login included (ADR 0027). */
  FROM_SERVER: 'ngsw-bypass',
  /** The header the api says its release in. */
  RELEASE_HEADER: 'X-Release',
  /** The app starting again by itself, when the api runs another release (ADR 0023). */
  RESTART: {
    /** How long it waits for the new release to come down before it looks for it again later, in milliseconds. */
    DOWNLOAD_TIMEOUT_MS: 10_000,
    /** For how long it keeps the page at the height it was at, as its answers arrive and fill it, in milliseconds. */
    FILL_TIMEOUT_MS: 10_000,
    /** What a person does to a page, as the browser calls it: from the first of these on, the page is in use. */
    USE_EVENTS: ['pointerdown', 'wheel', 'keydown'],
  },
  /** The menu's days are Rome's, wherever the phone is (ADR 0014). */
  TIME_ZONE: 'Europe/Rome',
  /** The language the pages are written in. */
  LOCALE: 'it-IT',
  /** The sections: in the header on a wide screen, in the bar at the bottom on a phone. */
  NAV_LINKS: [
    { path: '/oggi', label: 'Oggi', icon: 'sun' },
    { path: '/settimana', label: 'Settimana', icon: 'calendar' },
    { path: '/spesa', label: 'Spesa', icon: 'basket' },
    { path: '/ricette', label: 'Ricette', icon: 'book' },
  ] satisfies readonly NavLink[],
  /** The choices of the theme switch, in its order: Auto follows the system. */
  THEME_OPTIONS: [
    { mode: 'auto', label: 'Auto', icon: 'auto' },
    { mode: 'light', label: 'Chiaro', icon: 'sun' },
    { mode: 'dark', label: 'Scuro', icon: 'moon' },
  ] satisfies readonly ThemeOption[],
  /** The days of a week, which starts on Monday. */
  WEEK_DAYS: 7,
  /** The meals of a day, in its order. */
  MEALS: ['lunch', 'dinner'] satisfies readonly Meal[],
  /** What a meal is called, by itself and inside a sentence, and how the address of its page ends. */
  MEAL_WORDS: {
    lunch: { label: 'Pranzo', the: 'il pranzo', at: 'a pranzo', path: 'pranzo' },
    dinner: { label: 'Cena', the: 'la cena', at: 'a cena', path: 'cena' },
  } satisfies Record<Meal, { label: string; the: string; at: string; path: string }>,
  /** The hour of Rome from which a meal of the day is over, and the next one is the one to cook. */
  MEAL_ENDS: { lunch: 15, dinner: 22 } satisfies Record<Meal, number>,
  /** How many of the meals that come after the next one Oggi shows. */
  MEALS_AHEAD: 3,
  /** The protein foods of the week, in words. */
  PROTEIN_LABELS: {
    legumes: 'Legumi',
    fish: 'Pesce',
    preserved_fish: 'Pesce conservato',
    white_meat: 'Carne bianca',
    red_meat: 'Carne rossa',
    eggs: 'Uova',
    cheese: 'Formaggi',
  } satisfies Record<ProteinFood, string>,
  /** How long the search waits after the last letter before it asks the api, in milliseconds. */
  SEARCH_WAIT_MS: 250,
  /** The filters of Ricette whose choices do not depend on the recipes there are, in the order of the page. */
  FILTER_ROWS: [
    {
      param: 'minuti',
      label: 'Tempo',
      choices: [
        { value: '', label: 'Qualsiasi' },
        { value: '15', label: 'Fino a 15 min' },
        { value: '30', label: 'Fino a 30 min' },
        { value: '60', label: 'Fino a un’ora' },
      ],
    },
    {
      param: 'per',
      label: 'Per',
      choices: [
        { value: '', label: 'Tutti' },
        { value: 'solo', label: 'Da solo' },
        { value: 'for_two', label: 'Per due' },
      ],
    },
    {
      param: 'allena',
      label: 'Allena',
      choices: [
        { value: '', label: 'Tutto' },
        { value: 'hands', label: 'Tecnica' },
        { value: 'palate', label: 'Gusto' },
        { value: 'head', label: 'Conoscenza' },
        { value: 'imagination', label: 'Creatività' },
      ],
    },
    {
      param: 'stato',
      label: 'Stato',
      choices: [
        { value: '', label: 'Tutte' },
        { value: 'to_try', label: 'Da provare' },
        { value: 'made', label: 'Fatte' },
      ],
    },
  ] satisfies readonly FilterRow[],
  /** Who a recipe is for, in words. */
  AUDIENCE_LABELS: { solo: 'Da solo', for_two: 'Per due' } satisfies Record<Audience, string>,
  /** What a recipe trains, in words. */
  STIMULUS_LABELS: {
    hands: 'tecnica',
    palate: 'gusto',
    head: 'conoscenza',
    imagination: 'creatività',
  } satisfies Record<Stimulus, string>,
  /** How a recipe can turn out, in the order of its buttons. */
  RATINGS: ['good', 'ok', 'redo'] satisfies readonly Rating[],
  /** How a recipe turned out, in words. */
  RATING_LABELS: { good: 'Buona', ok: 'Ok', redo: 'Da rifare' } satisfies Record<Rating, string>,
  /** The first day a recipe can have been made: a year still being typed, such as 0002, comes before it. */
  FIRST_DAY: '2000-01-01',
  /** How the address of a recipe ends when its page is to open on how it turned out. */
  OUTCOMES_ANCHOR: 'esito',
  /** The path a recipe is a stage of, in words. */
  TRACK_LABELS: {
    tradition: 'Linea della tradizione',
    fish: 'Linea del pesce',
    east_asian: 'Linea Oriente',
  } satisfies Record<Track, string>,
  /**
   * What a scale and a jug measure, with the thousand of each: from there up, «1,2 kg» and not «1200 g». The litre has a
   * capital letter, because in «1 l» it reads as another 1.
   */
  MEASURES: { g: { small: 'g', large: 'kg' }, ml: { small: 'ml', large: 'L' } } satisfies Record<
    Measure,
    { small: string; large: string }
  >,
  /** The other units, in words: for one, and for more than one. A piece has no word: «2 uova». */
  UNIT_WORDS: {
    tablespoon: ['cucchiaio', 'cucchiai'],
    teaspoon: ['cucchiaino', 'cucchiaini'],
    pinch: ['pizzico', 'pizzichi'],
    handful: ['manciata', 'manciate'],
    piece: ['', ''],
    clove: ['spicchio', 'spicchi'],
    stalk: ['costa', 'coste'],
    slice: ['fetta', 'fette'],
    leaf: ['foglia', 'foglie'],
    sprig: ['rametto', 'rametti'],
    bunch: ['mazzo', 'mazzi'],
    fillet: ['filetto', 'filetti'],
    can: ['scatola', 'scatole'],
    small_can: ['scatoletta', 'scatolette'],
    jar: ['barattolo', 'barattoli'],
    sachet: ['bustina', 'bustine'],
    cube: ['cubetto', 'cubetti'],
    glass: ['bicchiere', 'bicchieri'],
    small_glass: ['bicchierino', 'bicchierini'],
    ladle: ['mestolo', 'mestoli'],
    portion: ['porzione', 'porzioni'],
  } satisfies Record<Exclude<Unit, Measure>, readonly [one: string, many: string]>,
  /** What a kitchen measures with, by weight, by volume or by hand: what is counted in any other unit is bought whole. */
  KITCHEN_MEASURES: [
    'g',
    'ml',
    'tablespoon',
    'teaspoon',
    'pinch',
    'handful',
    'glass',
    'small_glass',
    'ladle',
  ] satisfies readonly Unit[],
  /** What a line of the shopping list can wait for, to tell the ones the browser kept as they should be. */
  SHOPPING_STATUSES: { to_check: true, to_buy: true, taken: true } satisfies Record<ShoppingStatus, true>,
  /** The places where things are bought, in the order of the shopping list, and what they are called. */
  SHOPPING_PLACES: {
    produce: 'Frutta e verdura',
    dairy_and_eggs: 'Latticini, formaggi e uova',
    shelf: 'Scaffale',
    meat_and_fish: 'Carne e pesce',
    asian_shop: 'Negozio asiatico',
  } satisfies Record<Exclude<Aisle, 'at_home' | 'not_bought'>, string>,
  /** The parts of a whole a kitchen measures, with how they are written; 0 and 1 are the whole numbers around them. */
  FRACTIONS: [
    [0, ''],
    [1 / 8, '⅛'],
    [1 / 4, '¼'],
    [1 / 3, '⅓'],
    [1 / 2, '½'],
    [2 / 3, '⅔'],
    [3 / 4, '¾'],
    [1, ''],
  ] satisfies readonly (readonly [value: number, sign: string])[],
  /** The servings a recipe can be worked out for: the most is the api's own limit. */
  SERVINGS: { MIN: 1, MAX: 20 },
  /** The levels of the hob, from the lowest to the highest: the meter has a bar for each. */
  HEAT_LEVELS: [1, 2, 3, 4, 5, 6, 7, 8, 9],
  /** The space between the two tabs of a recipe and what they show, in pixels. */
  TABS_GAP: 14,
  /** The places a list or a recipe holds while it loads for the first time. */
  PLACES: [1, 2, 3, 4, 5, 6],
  /** What a page says when something does not load. */
  LOAD_PROBLEMS: {
    offline: { title: 'Non arrivo al server', text: 'Controlla la connessione e riprova.' },
    'signed-out': { title: 'L’accesso è scaduto', text: 'Entra di nuovo e torni a questa pagina.' },
    missing: { title: 'Questa ricetta non c’è', text: 'Non è mai stata scritta, o è stata tolta.' },
    failed: { title: 'Qualcosa non ha funzionato', text: 'Il server ha risposto con un errore. Riprova tra poco.' },
  } satisfies Record<LoadProblem, { title: string; text: string }>,
} as const;
