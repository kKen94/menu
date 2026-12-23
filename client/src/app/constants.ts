import type { Audience, FilterRow, LoadProblem, Measure, NavLink, Stimulus, ThemeOption, Track, Unit } from '@models';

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
    missing: { title: 'Qui non c’è niente', text: 'Quello che cerchi non esiste, o ha cambiato indirizzo.' },
    failed: { title: 'Qualcosa non ha funzionato', text: 'Il server ha risposto con un errore. Riprova tra poco.' },
  } satisfies Record<LoadProblem, { title: string; text: string }>,
} as const;
