import { ViewportScroller } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  IconComponent,
  LoadProblemComponent,
  RatingComponent,
  RecipeIngredientsComponent,
  RecipeOutcomesComponent,
  RecipeShoppingComponent,
  RecipeStepsComponent,
} from '@components';
import { CONSTANTS } from '@constants';
import { CLOCK, backOr, holdAppWhile, proteinTextOf, recipeHeaderOf, romeDayOf, servingsIn } from '@helpers';
import type { Recipe, RecipeTab, StepLine } from '@models';
import { CookingService, RecipeService, ScreenService, TimerService } from '@services';

/**
 * A recipe, to cook from: what it teaches, the ingredients for the servings chosen, the steps to tick, how it turned out,
 * the notes and the sources. A phone shows the ingredients and the steps one at a time.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:visibilitychange)': 'refresh()', '(window:online)': 'refresh()' },
  imports: [
    IconComponent,
    LoadProblemComponent,
    RatingComponent,
    RecipeIngredientsComponent,
    RecipeOutcomesComponent,
    RecipeShoppingComponent,
    RecipeStepsComponent,
    RouterLink,
  ],
  selector: 'menu-recipe',
  templateUrl: './recipe.component.html',
})
export class RecipeComponent {
  /** The recipe's id, from the page's address. */
  readonly id = input.required<string>();

  private readonly cookings = inject(CookingService);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly now = inject(CLOCK);
  private readonly recipes = inject(RecipeService);
  private readonly timers = inject(TimerService);
  private readonly viewport = inject(ViewportScroller);
  private readonly params = toSignal(inject(ActivatedRoute).queryParams, { requireSync: true });
  /** Now, as the page last saw it. */
  private readonly moment = signal(this.now());

  /** Goes back to where the recipe was opened from; to Ricette when it was opened by its address. */
  protected readonly goBack = backOr(() => '/ricette');
  /** The places held while the recipe loads for the first time. */
  protected readonly places = CONSTANTS.PLACES;
  /** The recipe, once it is there. */
  protected readonly recipe = computed(() => {
    const { value } = this.recipes.recipe();
    return value?.id === this.id() ? value : undefined;
  });
  /** Why the recipe did not load, or did not come up to date: then the one that is there stays. */
  protected readonly problem = computed(() => this.recipes.recipe().problem);
  /** What to say at the top: what the list knew of the recipe already, while the rest is on its way. */
  protected readonly header = computed(() => {
    const known = this.problem() === 'missing' ? undefined : this.recipes.summaryOf(this.id());
    const summary = this.recipe() ?? known;
    return summary && recipeHeaderOf(summary, romeDayOf(this.moment()));
  });
  /** What it gives one person of proteins, once the whole recipe is there and says it. */
  protected readonly proteins = computed(() => {
    const recipe = this.recipe();
    return recipe && proteinTextOf(recipe);
  });
  /** Whether the recipe is on its way. */
  protected readonly isLoading = computed(() => this.recipes.recipe().loading);

  /** The servings: the ones chosen, or the ones of the meal it was opened from; none while they are the recipe's own. */
  protected readonly servings = computed(
    () => this.cookings.of(this.id()).servings ?? servingsIn(this.params()['porzioni']),
  );
  /** The day it was made, when it was opened from a meal that is over, as the address has it. */
  protected readonly madeOn = computed<unknown>(() => this.params()['giorno']);
  /** The steps done, among the ones the recipe has. */
  protected readonly done = computed(() =>
    this.cookings.of(this.id()).done.filter(step => this.recipe()?.steps[step - 1] !== undefined),
  );
  /** The timers of its steps, by the step's number. */
  protected readonly stepTimers = computed(() => {
    const lines = this.timers.lines().filter(({ recipeId }) => recipeId === this.id());
    return Object.fromEntries(lines.map(line => [line.step, line]));
  });
  /** The half a phone opens on: the ingredients, or the steps when asked, or when the cooking has already begun. */
  private readonly firstTab = computed<RecipeTab>(() =>
    this.done().length > 0 || this.params()['vista'] === 'passi' ? 'steps' : 'ingredients',
  );
  private readonly chosenTab = signal<RecipeTab | undefined>(undefined);
  /** The half it shows. */
  protected readonly tab = computed(() => this.chosenTab() ?? this.firstTab());
  /** Where the page was when each half gave way to the other, in pixels from its top. */
  private readonly leftAt: Partial<Record<RecipeTab, number>> = {};

  constructor() {
    this.cookings.forgetOld();
    holdAppWhile(() => this.tab() !== this.firstTab());
    inject(ScreenService).keepOnHere();
    const title = inject(Title);
    effect(() => {
      const id = this.id();
      untracked(() => this.recipes.openRecipe(id));
    });
    effect(() => {
      const header = this.header();
      if (header) title.setTitle(`${header.title} · Menu`);
    });
  }

  /** Brings the recipe up to date when the page, or the network, comes back: it may have been corrected meanwhile. */
  protected refresh(): void {
    if (this.document.visibilityState !== 'visible') return;
    this.moment.set(this.now());
    this.cookings.forgetOld();
    this.recipes.openRecipe(this.id());
  }

  /**
   * Chooses the servings.
   *
   * @param servings - how many.
   */
  protected serve(servings: number): void {
    this.cookings.setServings(this.id(), servings);
  }

  /**
   * Ticks a step, or takes the tick off.
   *
   * @param step - its number, from 1.
   */
  protected toggleStep(step: number): void {
    this.cookings.toggleStep(this.id(), step);
  }

  /**
   * Starts the timer of a step.
   *
   * @param recipe - the recipe.
   * @param line - the step.
   */
  protected startTimer(recipe: Recipe, line: StepLine): void {
    this.timers.start(recipe, line);
  }

  /** Takes the tick off every step. */
  protected restart(): void {
    this.cookings.restart(this.id());
  }

  /**
   * Shows the other half on a phone, at the point where it was left: whoever checks an ingredient comes back to the same
   * step. One opened for the first time starts from its top, and nothing scrolls while the top of the recipe is in view.
   *
   * @param tab - the half to show.
   * @param tabs - the two buttons, which stay in sight as the page scrolls.
   * @param columns - the two halves.
   */
  protected show(tab: RecipeTab, tabs: HTMLElement, columns: HTMLElement): void {
    const [x, y] = this.viewport.getScrollPosition();
    // How much of this half has gone up, under the tabs.
    const hidden = tabs.getBoundingClientRect().bottom + CONSTANTS.TABS_GAP - columns.getBoundingClientRect().top;
    this.leftAt[this.tab()] = y;
    this.chosenTab.set(tab);
    afterNextRender(() => this.viewport.scrollToPosition([x, Math.max(y - hidden, this.leftAt[tab] ?? 0)]), {
      injector: this.injector,
    });
  }
}
