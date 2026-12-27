import { RecipeSummaryDto } from 'dto';
import type { RecipeSummary } from '@models';
import { toOutcomeDto } from './outcome.mapper.ts';

/**
 * Turns what a list shows of a recipe into the dto the client reads.
 *
 * @param recipe - the recipe; of a whole one, only what a list shows is taken.
 * @returns the dto, where a field with nothing in it is left out.
 */
export function toRecipeSummaryDto(recipe: RecipeSummary): RecipeSummaryDto {
  return Object.assign(new RecipeSummaryDto(), {
    id: recipe.id,
    title: recipe.title,
    subtitle: recipe.subtitle ?? undefined,
    cuisine: recipe.cuisine ?? undefined,
    tags: recipe.tags,
    track: recipe.track ?? undefined,
    stimuli: recipe.stimuli,
    audience: recipe.audience,
    servings: recipe.servings,
    totalMinutes: recipe.totalMinutes,
    lastOutcome: recipe.lastOutcome ? toOutcomeDto(recipe.lastOutcome) : undefined,
  } satisfies RecipeSummaryDto);
}
