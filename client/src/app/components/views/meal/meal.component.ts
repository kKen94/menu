import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  type ElementRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { IconComponent, LoadProblemComponent, RecipeChoicesComponent, ServingsComponent } from '@components';
import { CONSTANTS } from '@constants';
import { answerOf, backOr, dayLabelOf, holdAppWhile, mealCardOf, mealChangeOf, mondayOf, placeKeeper } from '@helpers';
import type { LoadProblem, Meal, MealCard, RecipeSummary } from '@models';
import { PlanService } from '@services';

/**
 * A meal of the plan: its dishes, for how many people it is, and the recipes to choose from. What the person does shows
 * at once, and is saved behind: while a change is on its way the next ones wait, and only the last of them leaves.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:visibilitychange)': 'refresh()',
    '(window:focus)': 'refresh()',
    '(window:online)': 'refresh()',
  },
  imports: [IconComponent, LoadProblemComponent, RecipeChoicesComponent, RouterLink, ServingsComponent],
  selector: 'menu-meal',
  templateUrl: './meal.component.html',
})
export class MealComponent {
  /** The day, from the page's address: the route lets only a day that exists through. */
  readonly day = input.required<string>();
  /** Which meal of that day, from the route. */
  readonly meal = input.required<Meal>();

  private readonly document = inject(DOCUMENT);
  private readonly plans = inject(PlanService);
  private readonly dishes = viewChild<ElementRef<HTMLElement>>('dishes');
  private readonly keepPlace = placeKeeper(() => this.dishes()?.nativeElement);

  /** The Monday of its week. */
  private readonly monday = computed(() => mondayOf(this.day()));
  /** Which meal it is, and of which day, in words. */
  protected readonly words = computed(() => ({
    label: CONSTANTS.MEAL_WORDS[this.meal()].label,
    day: dayLabelOf(this.day()),
  }));
  /** The meal as the plan has it; nothing until its week is known. */
  private readonly planned = computed(() => {
    const [day, meal] = [this.day(), this.meal()];
    const found = answerOf(this.plans.week())?.days.find(known => known.day === day);
    return found && mealCardOf({ day, meal }, found[meal]);
  });
  /** The meal as the person left it, while the plan does not have it yet. */
  private readonly draft = signal<MealCard | undefined>(undefined);
  /** The meal to show; nothing until the plan is known. */
  protected readonly shown = computed(() => {
    const [draft, planned] = [this.draft(), this.planned()];
    return draft?.path === planned?.path ? draft : planned;
  });
  /** Whether the plan is on its way. */
  protected readonly isLoading = computed(() => this.plans.week().loading);
  /** Why the plan did not load, or did not come up to date. */
  protected readonly problem = computed(() => this.plans.week().problem);
  /** Whether the person has changed something here. */
  protected readonly isChanged = signal(false);
  /** Whether a change is on its way. */
  protected readonly isSaving = signal(false);
  /** Why the last change did not get through. */
  protected readonly saveProblem = signal<LoadProblem | undefined>(undefined);
  /** Goes back to where the page was opened from; to its week when it was opened by its address. */
  protected readonly goBack = backOr(() => `/settimana?dal=${this.monday()}`);

  constructor() {
    const title = inject(Title);
    holdAppWhile(() => this.draft() !== undefined);
    effect(() => {
      const monday = this.monday();
      untracked(() => this.plans.openWeek(monday));
    });
    effect(() => title.setTitle(`${this.words().label} di ${this.words().day} · Menu`));
  }

  /** Brings the plan up to date when the page, the window or the network comes back: Claude changes it too. */
  protected refresh(): void {
    if (this.document.visibilityState === 'visible' && !this.isSaving()) this.plans.openWeek(this.monday());
  }

  /**
   * Chooses for how many people the meal is.
   *
   * @param meal - the meal, as it is shown.
   * @param servings - how many.
   */
  protected serve(meal: MealCard, servings: number): void {
    this.set(meal, servings, meal.dishes);
  }

  /**
   * Puts a recipe in the meal, or takes it out. The first one says for how many people the meal is.
   *
   * @param meal - the meal, as it is shown.
   * @param recipe - the recipe.
   */
  protected toggle(meal: MealCard, recipe: RecipeSummary): void {
    const others = meal.dishes.filter(({ id }) => id !== recipe.id);
    const dishes = others.length < meal.dishes.length ? others : [...meal.dishes, recipe];
    this.set(meal, meal.main ? meal.servings : recipe.servings, dishes);
  }

  /** Tries again to save the meal as the person left it. */
  protected saveAgain(): void {
    void this.save();
  }

  /**
   * Changes what the meal is: it shows at once.
   *
   * @param slot - the meal.
   * @param servings - for how many people it is now.
   * @param dishes - its dishes now.
   */
  private set({ day, meal }: MealCard, servings: number, dishes: readonly RecipeSummary[]): void {
    this.draft.set(mealCardOf({ day, meal }, { servings, dishes: [...dishes] }));
    this.isChanged.set(true);
    void this.save();
  }

  /** Saves the meal, and saves it again while the person goes on changing it. */
  private async save(): Promise<void> {
    if (this.isSaving()) return;
    this.isSaving.set(true);
    let sent: MealCard | undefined;
    let problem: LoadProblem | undefined;
    for (let next = this.draft(); next && next !== sent; next = this.draft()) {
      sent = next;
      problem = await this.plans.change([mealChangeOf(sent, sent)], mondayOf(sent.day));
    }
    this.isSaving.set(false);
    this.saveProblem.set(problem);
    if (!problem) this.draft.set(undefined);
    this.keepPlace();
  }
}
