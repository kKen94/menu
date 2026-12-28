import { CONSTANTS } from '@constants';
import type { Recipe, RecipeHeader, RecipeSummary } from '@models';
import { fractionOf } from './amounts.helper';
import { outcomeRowOf } from './outcome.helper';
import { minutesLabelOf } from './times.helper';

/** Joins words as a sentence does: «uova, formaggi e legumi». */
const LIST = new Intl.ListFormat(CONSTANTS.LOCALE, { type: 'conjunction' });

/**
 * Writes what the page of a recipe says at its top.
 *
 * @param recipe - the recipe, as a list knows it: the page has this much before the rest arrives.
 * @param today - today, in Rome.
 * @returns the top of the page, in words.
 */
export function recipeHeaderOf(recipe: RecipeSummary, today: string): RecipeHeader {
  const { title, subtitle, tags, track, stimuli, lastOutcome } = recipe;
  const trains = stimuli.map(stimulus => CONSTANTS.STIMULUS_LABELS[stimulus]).join(', ');
  return {
    title,
    subtitle,
    tags: tags.join(' · '),
    facts: [...recipeFactsOf(recipe), `Allena: ${trains}`],
    track: track && CONSTANTS.TRACK_LABELS[track],
    last: lastOutcome && outcomeRowOf(lastOutcome, today),
  };
}

/**
 * What a recipe is, in a few words.
 *
 * @param recipe - the recipe, as a list knows it.
 * @returns where it comes from, when it says it, and how long it takes.
 */
export function recipeFactsOf({ cuisine, totalMinutes }: RecipeSummary): readonly string[] {
  return [...(cuisine ? [cuisine] : []), minutesLabelOf(totalMinutes)];
}

/**
 * Says what a recipe gives one person of proteins: about how many grams, all the ingredients counted, and how many
 * portions of each protein food. A line never ends between a number and its word.
 *
 * @param recipe - the recipe, whole.
 * @returns the words, such as «circa 39 g in tutto, con ¾ di porzione di formaggi»; empty when it says neither.
 */
export function proteinTextOf({ proteinGrams, proteins }: Recipe): string {
  const foods = LIST.format(
    proteins.map(({ food, portions }) => `${portionsOf(portions)} di ${CONSTANTS.PROTEIN_LABELS[food].toLowerCase()}`),
  );
  if (proteinGrams === undefined) return foods;
  return `circa ${proteinGrams}\u00a0g in tutto${foods && `, con ${foods}`}`;
}

/**
 * Writes a number of portions.
 *
 * @param portions - how many.
 * @returns the number, as a kitchen fraction, with its word: «¾ di porzione», «1 porzione», «1½ porzioni».
 */
function portionsOf(portions: number): string {
  const amount = fractionOf(portions);
  // «½ porzione» is read «mezza porzione», while the other fractions are «di porzione».
  if (amount === '1' || amount === '½') return `${amount}\u00a0porzione`;
  return `${amount}\u00a0${portions < 1 ? 'di porzione' : 'porzioni'}`;
}
