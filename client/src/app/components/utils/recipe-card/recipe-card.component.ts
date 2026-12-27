import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CONSTANTS } from '@constants';
import { recipeFactsOf } from '@helpers';
import type { RecipeSummary } from '@models';
import { RatingComponent } from '../rating/rating.component';

/**
 * A recipe in a list: what it is, where it comes from, how long it takes, who it is for and how it turned out the last time.
 * It opens the recipe.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'grid' },
  imports: [RatingComponent, RouterLink],
  selector: 'menu-recipe-card',
  templateUrl: './recipe-card.component.html',
})
export class RecipeCardComponent {
  /** The recipe. */
  readonly recipe = input.required<RecipeSummary>();

  /** Its facts, in a few words each. */
  protected readonly facts = computed(() => [
    ...recipeFactsOf(this.recipe()),
    CONSTANTS.AUDIENCE_LABELS[this.recipe().audience],
  ]);
}
