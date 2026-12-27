import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { CONSTANTS } from '@constants';
import { ingredientLineOf } from '@helpers';
import type { Recipe } from '@models';
import { IconComponent } from '../icon/icon.component';

/**
 * The ingredients of a recipe, worked out for the servings chosen here (R6), and the tools it needs. What the page puts
 * inside goes under the servings.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  imports: [IconComponent],
  selector: 'menu-recipe-ingredients',
  templateUrl: './recipe-ingredients.component.html',
})
export class RecipeIngredientsComponent {
  /** The recipe. */
  readonly recipe = input.required<Recipe>();
  /** The servings chosen. */
  readonly servings = input.required<number>();
  /** The person chooses other servings. */
  readonly servingsChange = output<number>();

  /** The fewest and the most servings. */
  protected readonly limits = CONSTANTS.SERVINGS;
  /** The ingredients, in words. */
  protected readonly lines = computed(() => {
    const factor = this.servings() / this.recipe().servings;
    return this.recipe().ingredients.map(ingredient => ingredientLineOf(ingredient, factor));
  });
}
