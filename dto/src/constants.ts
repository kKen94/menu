/**
 * The values some fields of a recipe choose from. The decorators check them and the types are made of them, so the two
 * cannot disagree. They are the api's own (`CONSTANTS.RECIPE` in api/src/constants.ts), which this package may not
 * import: the contract test fails when the two differ.
 */
export const RECIPE_VALUES = {
  STIMULI: ['hands', 'palate', 'head', 'imagination'],
  TRACKS: ['tradition', 'fish', 'east_asian'],
  AUDIENCES: ['solo', 'for_two'],
  AISLES: ['produce', 'dairy_and_eggs', 'shelf', 'meat_and_fish', 'asian_shop', 'at_home', 'not_bought'],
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
  STEP_KINDS: ['cook', 'taste'],
  STATUSES: ['to_try', 'made'],
  PROTEIN_FOODS: ['legumes', 'fish', 'preserved_fish', 'white_meat', 'red_meat', 'eggs', 'cheese'],
} as const;

/** The values an outcome chooses from: the api's own (`CONSTANTS.OUTCOME`), like the ones above. */
export const OUTCOME_VALUES = {
  RATINGS: ['good', 'ok', 'redo'],
} as const;

/** What Home Assistant can make of a timer: the api's own (`CONSTANTS.HOME`), like the ones above. */
export const HOME_VALUES = {
  ANSWERS: ['not_connected', 'taken', 'no_answer'],
} as const;

/** The values a meal of the plan chooses from: the api's own (`CONSTANTS.PLAN`), like the ones above. */
export const PLAN_VALUES = {
  MEALS: ['lunch', 'dinner'],
} as const;

/** The values a line of the shopping list chooses from: the api's own (`CONSTANTS.SHOPPING`), like the ones above. */
export const SHOPPING_VALUES = {
  STATUSES: ['to_check', 'to_buy', 'taken'],
} as const;
