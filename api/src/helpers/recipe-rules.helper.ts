import { CONSTANTS } from '@constants';
import type {
  FieldProblem,
  RecipeContent,
  RecipeFilters,
  RecipeIngredient,
  RecipeNote,
  RecipeProtein,
  RecipeSource,
  RecipeStep,
} from '@models';
import { blankProblems, lengthProblems, rangeProblems, repeatedProblems } from './field-problems.helper.ts';

/**
 * Checks a recipe's id (ADR 0016).
 *
 * @param id - the id.
 * @returns the problem, in a list to spread; empty when there is none.
 */
export function recipeIdProblems(id: string): FieldProblem[] {
  const { PATTERN, MAX_LENGTH } = CONSTANTS.RECIPE.ID;
  if (PATTERN.test(id) && id.length <= MAX_LENGTH) return [];
  const problem = `is not an id: it is lower-case words joined by dashes, such as "cacio-e-pepe", up to ${MAX_LENGTH} characters`;
  return [{ field: 'id', problem }];
}

/**
 * Checks what a recipe holds (R1, R2). A field left out is not checked, so the same rules hold for a new recipe, which
 * has them all, and for a change.
 *
 * @param content - what the recipe holds, or the fields to change.
 * @returns every field that breaks a rule; empty when there is none.
 */
export function recipeProblems(content: Partial<RecipeContent>): FieldProblem[] {
  const { ingredients, steps, notes, sources, proteins } = content;
  return [
    ...(['title', 'subtitle', 'cuisine', 'timeNote', 'lesson'] as const).flatMap(field =>
      blankProblems(field, content[field]),
    ),
    ...(['tags', 'searchWords', 'equipment'] as const).flatMap(field =>
      (content[field] ?? []).flatMap((value, index) => blankProblems(`${field}.${index}`, value)),
    ),
    ...(['tags', 'searchWords', 'stimuli', 'equipment'] as const).flatMap(field =>
      repeatedProblems(field, content[field]),
    ),
    ...rangeProblems(
      'searchWords',
      content.searchWords?.length,
      CONSTANTS.RECIPE.SEARCH_WORDS,
      'the number of search words',
    ),
    ...rangeProblems('servings', content.servings, CONSTANTS.RECIPE.SERVINGS, 'the number of servings'),
    ...rangeProblems('totalMinutes', content.totalMinutes, CONSTANTS.RECIPE.TOTAL_MINUTES, 'the time in minutes'),
    ...rangeProblems(
      'proteinGrams',
      content.proteinGrams,
      CONSTANTS.RECIPE.PROTEIN_GRAMS,
      'the protein one serving gives, in grams,',
    ),
    ...(ingredients?.length === 0
      ? [{ field: 'ingredients', problem: 'is empty: a recipe has at least one ingredient' }]
      : []),
    ...(ingredients ?? []).flatMap((ingredient, index) => ingredientProblems(`ingredients.${index}`, ingredient)),
    ...(steps && !steps.some(step => step.kind === 'taste')
      ? [{ field: 'steps', problem: 'has no step of kind "taste": a recipe has at least one' }]
      : []),
    ...(steps ?? []).flatMap((step, index) => stepProblems(`steps.${index}`, step)),
    ...(notes ?? []).flatMap((note, index) => noteProblems(`notes.${index}`, note)),
    ...(sources ?? []).flatMap((source, index) => sourceProblems(`sources.${index}`, source)),
    ...(proteins ?? []).flatMap((protein, index) => proteinProblems(`proteins.${index}`, protein)),
    ...repeatedProblems(
      'proteins',
      proteins?.map(({ food }) => food),
    ),
  ];
}

/**
 * Checks what a search asks for.
 *
 * @param filters - the filters.
 * @returns every filter that breaks a rule; empty when there is none.
 */
export function recipeFilterProblems(filters: RecipeFilters): FieldProblem[] {
  const { SEARCH, SEARCH_LIMIT, TOTAL_MINUTES } = CONSTANTS.RECIPE;
  return [
    ...(['words', 'cuisine', 'tag', 'ingredient'] as const).flatMap(field => blankProblems(field, filters[field])),
    ...lengthProblems('words', filters.words, SEARCH.MAX_LENGTH),
    ...rangeProblems('maxMinutes', filters.maxMinutes, TOTAL_MINUTES, 'the time in minutes'),
    ...rangeProblems('limit', filters.limit, SEARCH_LIMIT, 'the number of recipes to give back'),
  ];
}

/**
 * @param at - where the ingredient is, such as `ingredients.0`.
 * @param ingredient - the ingredient.
 * @returns every field of it that breaks a rule.
 */
function ingredientProblems(at: string, ingredient: RecipeIngredient): FieldProblem[] {
  const { quantity, quantityMax, unit, amountText } = ingredient;
  const problems = (['name', 'namePlural', 'amountText', 'buyAs', 'note'] as const).flatMap(field =>
    blankProblems(`${at}.${field}`, ingredient[field]),
  );
  if (quantity === null) {
    const orphan = unit !== null ? 'unit' : quantityMax !== null ? 'quantityMax' : undefined;
    if (orphan !== undefined) {
      const problem = `is missing: ${orphan} goes with it, while an amount in words goes in amountText alone`;
      problems.push({ field: `${at}.quantity`, problem });
    }
    return problems;
  }
  if (!(quantity > 0)) problems.push({ field: `${at}.quantity`, problem: `is ${quantity}: a quantity is more than 0` });
  if (quantityMax !== null && !(quantityMax > quantity)) {
    const problem = `is ${quantityMax}: the upper end of a range is more than its start, ${quantity}`;
    problems.push({ field: `${at}.quantityMax`, problem });
  }
  if (unit === null) {
    const problem = 'is missing: a quantity goes with its unit, which is "piece" for what is counted';
    problems.push({ field: `${at}.unit`, problem });
  }
  if (amountText !== null) {
    const problem =
      'is there with a quantity: an amount is a number or some words, not both, and a remark goes in note';
    problems.push({ field: `${at}.amountText`, problem });
  }
  return problems;
}

/**
 * @param at - where the step is, such as `steps.0`.
 * @param step - the step.
 * @returns every field of it that breaks a rule.
 */
function stepProblems(at: string, step: RecipeStep): FieldProblem[] {
  const { heatLevel, heatLevelAfter, durationSeconds, durationMaxSeconds } = step;
  const { HEAT_LEVEL, DURATION_SECONDS } = CONSTANTS.RECIPE;
  const problems = [
    ...(['section', 'text', 'cue'] as const).flatMap(field => blankProblems(`${at}.${field}`, step[field])),
    ...rangeProblems(`${at}.heatLevel`, heatLevel, HEAT_LEVEL, 'the heat level'),
    ...rangeProblems(`${at}.heatLevelAfter`, heatLevelAfter, HEAT_LEVEL, 'the heat level'),
    ...rangeProblems(`${at}.durationSeconds`, durationSeconds, DURATION_SECONDS, 'the duration in seconds'),
    ...rangeProblems(`${at}.durationMaxSeconds`, durationMaxSeconds, DURATION_SECONDS, 'the duration in seconds'),
  ];
  if (heatLevelAfter !== null && heatLevel === null) {
    problems.push({ field: `${at}.heatLevel`, problem: 'is missing: heatLevelAfter is the level the step moves to' });
  } else if (heatLevelAfter !== null && heatLevelAfter === heatLevel) {
    const problem = `is ${heatLevelAfter}, as heatLevel: leave it out when the level does not change`;
    problems.push({ field: `${at}.heatLevelAfter`, problem });
  }
  if (durationMaxSeconds !== null && durationSeconds === null) {
    const problem = 'is missing: durationMaxSeconds is the upper end of a range that starts there';
    problems.push({ field: `${at}.durationSeconds`, problem });
  } else if (durationMaxSeconds !== null && durationSeconds !== null && !(durationMaxSeconds > durationSeconds)) {
    const problem = `is ${durationMaxSeconds}: the upper end of a range is more than its start, ${durationSeconds}`;
    problems.push({ field: `${at}.durationMaxSeconds`, problem });
  }
  return problems;
}

/**
 * @param at - where the note is, such as `notes.0`.
 * @param note - the note.
 * @returns every field of it that breaks a rule.
 */
function noteProblems(at: string, { title, text, items }: RecipeNote): FieldProblem[] {
  return [
    ...blankProblems(`${at}.title`, title),
    ...blankProblems(`${at}.text`, text),
    ...items.flatMap((item, index) => blankProblems(`${at}.items.${index}`, item)),
    ...(text === null && items.length === 0
      ? [{ field: at, problem: 'says nothing: a note has some text, a list of items or both' }]
      : []),
  ];
}

/**
 * @param at - where the source is, such as `sources.0`.
 * @param source - the source.
 * @returns every field of it that breaks a rule.
 */
function sourceProblems(at: string, { label, url }: RecipeSource): FieldProblem[] {
  const isWebAddress = url === null || (/^https?:\/\//i.test(url) && URL.canParse(url));
  return [
    ...blankProblems(`${at}.label`, label),
    ...(isWebAddress
      ? []
      : [{ field: `${at}.url`, problem: 'is not a web address: it starts with https:// or http://' }]),
  ];
}

/**
 * @param at - where the protein food is, such as `proteins.0`.
 * @param protein - the protein food.
 * @returns the problem, in a list to spread; empty when there is none.
 */
function proteinProblems(at: string, { portions }: RecipeProtein): FieldProblem[] {
  return portions > 0 ? [] : [{ field: `${at}.portions`, problem: `is ${portions}: portions are more than 0` }];
}
