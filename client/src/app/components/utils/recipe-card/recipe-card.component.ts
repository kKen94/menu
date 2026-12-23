import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CONSTANTS } from '@constants';
import { minutesLabelOf } from '@helpers';
import type { RecipeSummary } from '@models';

/** A recipe in a list: what it is, where it comes from, how long it takes and who it is for. It opens the recipe. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'grid' },
  imports: [RouterLink],
  selector: 'menu-recipe-card',
  templateUrl: './recipe-card.component.html',
})
export class RecipeCardComponent {
  /** The recipe. */
  readonly recipe = input.required<RecipeSummary>();

  /** Its facts, in a few words each. */
  protected readonly facts = computed(() => {
    const { cuisine, totalMinutes, audience } = this.recipe();
    return [cuisine ?? '', minutesLabelOf(totalMinutes), CONSTANTS.AUDIENCE_LABELS[audience]].filter(Boolean);
  });
}
