import { RecipeDto, RecipeNoteDto, RecipeProteinDto, RecipeSourceDto, RecipeStepDto } from 'dto';
import type { SavedRecipe } from '@models';
import { toOutcomeDto } from './outcome.mapper.ts';
import { toRecipeIngredientDto } from './recipe-ingredient.mapper.ts';
import { toRecipeSummaryDto } from './recipe-summary.mapper.ts';

/**
 * Turns a whole recipe into the dto the client reads.
 *
 * @param recipe - the recipe from RecipeService.
 * @returns the dto `GET /api/recipes/:id` answers with, where a field with nothing in it is left out.
 */
export function toRecipeDto(recipe: SavedRecipe): RecipeDto {
  return Object.assign(new RecipeDto(), {
    ...toRecipeSummaryDto(recipe),
    timeNote: recipe.timeNote ?? undefined,
    lesson: recipe.lesson ?? undefined,
    equipment: recipe.equipment,
    ingredients: recipe.ingredients.map(ingredient => toRecipeIngredientDto(ingredient)),
    steps: recipe.steps.map(step =>
      Object.assign(new RecipeStepDto(), {
        section: step.section ?? undefined,
        kind: step.kind,
        text: step.text,
        heatLevel: step.heatLevel ?? undefined,
        heatLevelAfter: step.heatLevelAfter ?? undefined,
        cue: step.cue ?? undefined,
        durationSeconds: step.durationSeconds ?? undefined,
        durationMaxSeconds: step.durationMaxSeconds ?? undefined,
      } satisfies RecipeStepDto),
    ),
    notes: recipe.notes.map(note =>
      Object.assign(new RecipeNoteDto(), {
        title: note.title ?? undefined,
        text: note.text ?? undefined,
        items: note.items,
      } satisfies RecipeNoteDto),
    ),
    sources: recipe.sources.map(source =>
      Object.assign(new RecipeSourceDto(), {
        label: source.label,
        url: source.url ?? undefined,
      } satisfies RecipeSourceDto),
    ),
    proteins: recipe.proteins.map(protein =>
      Object.assign(new RecipeProteinDto(), {
        food: protein.food,
        portions: protein.portions,
      } satisfies RecipeProteinDto),
    ),
    proteinGrams: recipe.proteinGrams ?? undefined,
    outcomes: recipe.outcomes.map(outcome => toOutcomeDto(outcome)),
  } satisfies RecipeDto);
}
