import type { Recipe, RecipeIngredient, RecipeStep, SavedRecipe } from '@models';

/**
 * @param changes - the fields that matter to the spec.
 * @returns an ingredient with everything else empty.
 */
export function sampleIngredient(changes: Partial<RecipeIngredient> = {}): RecipeIngredient {
  return {
    name: 'Salt',
    namePlural: null,
    quantity: null,
    quantityMax: null,
    unit: null,
    amountText: null,
    wholeOnly: false,
    aisle: 'at_home',
    buyAs: null,
    note: null,
    ...changes,
  };
}

/**
 * @param changes - the fields that matter to the spec.
 * @returns a step with everything else empty.
 */
export function sampleStep(changes: Partial<RecipeStep> = {}): RecipeStep {
  return {
    section: null,
    kind: 'cook',
    text: 'Stir.',
    heatLevel: null,
    heatLevelAfter: null,
    cue: null,
    durationSeconds: null,
    durationMaxSeconds: null,
    ...changes,
  };
}

/**
 * A whole recipe, with every field filled at least once, that breaks no rule.
 *
 * @param changes - the fields that matter to the spec.
 * @returns the recipe, new each time, so a spec can change it.
 */
export function sampleRecipe(changes: Partial<Recipe> = {}): Recipe {
  return {
    id: 'egg-and-pea-soup',
    title: 'Egg and pea soup',
    subtitle: 'One pot, and an egg that sets in the broth',
    cuisine: 'Italia',
    tags: ['Soup', 'Quick'],
    searchWords: ['Starter', 'Winter evening', 'Legumes', 'Light', 'Meatless', 'Warm', 'Cheap', 'Leftovers'],
    track: 'tradition',
    stimuli: ['hands', 'palate'],
    audience: 'for_two',
    servings: 2,
    totalMinutes: 25,
    timeNote: '10 minutes of work, 15 on the stove',
    lesson: 'An egg sets gently in a broth that no longer boils.',
    equipment: ['A pot with a lid'],
    ingredients: [
      sampleIngredient({
        name: 'Egg',
        namePlural: 'Eggs',
        quantity: 2,
        unit: 'piece',
        wholeOnly: true,
        aisle: 'shelf',
      }),
      sampleIngredient({ name: 'Peas', quantity: 150, quantityMax: 200, unit: 'g', aisle: 'shelf', buyAs: '1 bag' }),
      sampleIngredient({ name: 'Broth', quantity: 1 / 3, unit: 'jar', note: 'A light one' }),
      sampleIngredient({ amountText: 'to taste' }),
    ],
    steps: [
      sampleStep({
        section: 'The soup',
        text: 'Bring the broth to a boil, then add the peas.',
        heatLevel: 9,
        heatLevelAfter: 6,
        cue: 'The peas float',
        durationSeconds: 480,
        durationMaxSeconds: 600,
      }),
      sampleStep({ section: 'The eggs', kind: 'taste', text: 'The broth: does it need salt?' }),
    ],
    notes: [
      { title: 'Leftovers', text: 'Two days in the fridge.', items: [] },
      { title: null, text: null, items: ['Fresh peas in spring', 'Frozen ones the rest of the year'] },
    ],
    sources: [
      { label: 'A cookbook', url: null },
      { label: 'A website', url: 'https://example.com/soup' },
    ],
    proteins: [
      { food: 'legumes', portions: 0.5 },
      { food: 'eggs', portions: 1 },
    ],
    proteinGrams: 12,
    ...changes,
  };
}

/**
 * @param changes - the fields that matter to the spec, or a whole recipe.
 * @returns the recipe as it comes back once it is saved: nobody has made it yet, unless there are outcomes.
 */
export function sampleSavedRecipe({
  outcomes = [],
  ...changes
}: Partial<Omit<SavedRecipe, 'lastOutcome'>> = {}): SavedRecipe {
  return { ...sampleRecipe(changes), outcomes, lastOutcome: outcomes[0] ?? null };
}
