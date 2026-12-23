import { CONSTANTS } from '@constants';
import type { RecipeHeader, RecipeSummary } from '@models';
import { minutesLabelOf } from './times.helper';

/**
 * Writes what the page of a recipe says at its top.
 *
 * @param recipe - the recipe, as a list knows it: the page has this much before the rest arrives.
 * @returns the top of the page, in words.
 */
export function recipeHeaderOf(recipe: RecipeSummary): RecipeHeader {
  const { title, subtitle, cuisine, tags, track, stimuli, totalMinutes } = recipe;
  const trains = stimuli.map(stimulus => CONSTANTS.STIMULUS_LABELS[stimulus]).join(', ');
  return {
    title,
    subtitle,
    tags: tags.join(' · '),
    facts: [...(cuisine ? [cuisine] : []), minutesLabelOf(totalMinutes), `Allena: ${trains}`],
    track: track && CONSTANTS.TRACK_LABELS[track],
  };
}
