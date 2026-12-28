import type { Recipe, RecipeQuery, RecipeStep, RecipeSummary } from '@models';

/** A recipe as a list shows it. */
export const SAMPLE_SUMMARY: RecipeSummary = {
  id: 'lemon-pasta',
  title: 'Lemon pasta',
  subtitle: 'Creamy without cream',
  cuisine: 'Italy',
  tags: ['First course', 'Pasta'],
  track: 'tradition',
  stimuli: ['hands', 'palate'],
  audience: 'for_two',
  servings: 2,
  totalMinutes: 25,
};

/** The same recipe, whole, with something in each of its parts. */
export const SAMPLE_RECIPE: Recipe = {
  ...SAMPLE_SUMMARY,
  timeNote: '10 minutes of work',
  lesson: 'The cooking water binds the sauce.',
  equipment: ['A wide pan'],
  ingredients: [
    { name: 'Pasta', quantity: 180, unit: 'g', wholeOnly: false, aisle: 'shelf' },
    { name: 'Lemon', namePlural: 'Lemons', note: 'Unwaxed', quantity: 1, wholeOnly: true, aisle: 'produce' },
    { name: 'Salt', amountText: 'to taste', wholeOnly: false, aisle: 'shelf' },
  ],
  steps: [
    { section: 'Pasta', kind: 'cook', text: 'Boil the pasta.', heatLevel: 9, heatLevelAfter: 6, durationSeconds: 480 },
    { section: 'Sauce', kind: 'cook', text: 'Melt the butter.', cue: 'it stops foaming' },
    { section: 'Sauce', kind: 'taste', text: 'Is there enough lemon?' },
  ],
  notes: [{ title: 'Leftovers', text: 'They keep for a day.', items: [] }, { items: ['No parsley? Use thyme.'] }],
  sources: [{ label: 'The book of lemons', url: 'https://example.com/lemons' }, { label: 'A neighbour' }],
  proteins: [{ food: 'cheese', portions: 0.75 }],
  proteinGrams: 21,
  outcomes: [],
};

/** Another recipe of the list. */
export const PIE: RecipeSummary = { ...SAMPLE_SUMMARY, id: 'apple-pie', title: 'Apple pie' };

/** The recipes there are, as the api answers. */
export const RECIPE_LIST = { recipes: [SAMPLE_SUMMARY], cuisines: ['Italy'], tags: ['Pasta'] };

/** Three steps, in two sections; the first takes some time. */
export const STEPS: RecipeStep[] = [
  { section: 'Pasta', kind: 'cook', text: 'Boil it.', durationSeconds: 480, durationMaxSeconds: 600 },
  { section: 'Sauce', kind: 'cook', text: 'Melt the butter.' },
  { section: 'Sauce', kind: 'taste', text: 'Enough lemon?' },
];

/** Every filter there is, in use. */
export const FULL_QUERY: RecipeQuery = {
  cerca: 'lemon',
  cucina: 'Italy',
  tipo: 'Pasta',
  minuti: '30',
  per: 'solo',
  allena: 'head',
  stato: 'to_try',
};

/** The choices of a filter: every cuisine, or one of them. */
export const CUISINE_CHOICES = [
  { value: '', label: 'Tutte' },
  { value: 'Italy', label: 'Italy' },
  { value: 'Japan', label: 'Japan' },
];
