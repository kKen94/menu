import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { CONSTANTS } from '@constants';
import { holdAppWhile, ratingLabelsOf, recipeFactsOf, scrollBackTo } from '@helpers';
import type { RecipeSummary } from '@models';
import { RecipeService } from '@services';
import { IconComponent } from '../icon/icon.component';
import { LoadProblemComponent } from '../load-problem/load-problem.component';
import { SearchFieldComponent } from '../search-field/search-field.component';

/** The recipe book, to choose from: a search, and a button for each recipe, pressed when it is chosen already. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  imports: [IconComponent, LoadProblemComponent, SearchFieldComponent],
  selector: 'menu-recipe-choices',
  templateUrl: './recipe-choices.component.html',
})
export class RecipeChoicesComponent {
  /** The recipes chosen already. */
  readonly chosen = input.required<readonly RecipeSummary[]>();
  /** The person chooses a recipe, or takes it back. */
  readonly choose = output<RecipeSummary>();

  private readonly injector = inject(Injector);
  private readonly recipes = inject(RecipeService);

  /** What is typed in the search. */
  protected readonly typed = signal('');
  /** The words asked for last. */
  private readonly words = signal('');
  /** The recipes that have those words, as far as they have loaded. */
  protected readonly list = this.recipes.choices;
  /** Whether what was asked here has had an answer: until then the list may still be the one of another search. */
  private readonly hasAnswer = linkedSignal<boolean, boolean>({
    source: () => this.list().answered,
    computation: (answered, previous) => answered || previous?.value === true,
  });
  /** The recipes, each with its facts; the ones of the words before stay until the new ones arrive. */
  protected readonly rows = computed(() =>
    this.hasAnswer()
      ? this.list().value?.recipes.map(recipe => ({
          recipe,
          facts: [...recipeFactsOf(recipe), ...ratingLabelsOf(recipe)].join(' · '),
          pressed: this.chosen().some(({ id }) => id === recipe.id),
        }))
      : undefined,
  );
  /** Whether the recipes shown are still the ones of the words before. */
  protected readonly isOld = computed(() => this.list().loading && !this.list().answered);
  /** The places held while the recipes load for the first time. */
  protected readonly places = CONSTANTS.PLACES;

  constructor() {
    this.recipes.openChoices('');
    holdAppWhile(() => this.typed() !== '');
    effect(onCleanup => {
      if (this.typed().trim() === this.words()) return;
      const timer = setTimeout(() => this.search(), CONSTANTS.SEARCH_WAIT_MS);
      onCleanup(() => clearTimeout(timer));
    });
  }

  /**
   * Chooses a recipe, or takes it back, and keeps it under the finger: the dishes above the list are one more, or fewer.
   *
   * @param recipe - the recipe.
   * @param event - the button's event.
   */
  protected pick(recipe: RecipeSummary, event: Event): void {
    const button = event.currentTarget as HTMLElement;
    const { top } = button.getBoundingClientRect();
    this.choose.emit(recipe);
    afterNextRender(() => scrollBackTo(button, top), { injector: this.injector });
  }

  /** Asks for the recipes that have the words typed. */
  protected search(): void {
    this.words.set(this.typed().trim());
    this.recipes.openChoices(this.words());
  }

  /** Empties the search: every recipe comes back. */
  protected clear(): void {
    this.typed.set('');
    this.search();
  }
}
