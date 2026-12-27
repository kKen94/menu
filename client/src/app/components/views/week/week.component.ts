import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  DestroyRef,
  type ElementRef,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { IconComponent, LoadProblemComponent, WeekMealComponent, WeekShoppingComponent } from '@components';
import { CONSTANTS } from '@constants';
import {
  CLOCK,
  addDays,
  answerOf,
  cuisinesOf,
  holdAppWhile,
  isDay,
  mealChangeOf,
  mondayOf,
  placeKeeper,
  placedTextOf,
  proteinRowsOf,
  recipesToBuyOf,
  romeDayOf,
  weekDaysOf,
  weekLabelOf,
} from '@helpers';
import type { LoadProblem, MealCard, MealChange } from '@models';
import { PlanService, RecipeService } from '@services';

/**
 * Settimana: what to cook from Monday to Sunday (S2), with the ways to move a meal and to put a recipe in the plan, the
 * shopping for it (P1) and its proteins (S3). The page's address holds the week and the recipe looking for its place.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'cancel()',
    '(document:visibilitychange)': 'refresh()',
    '(window:focus)': 'refresh()',
    '(window:online)': 'refresh()',
  },
  imports: [IconComponent, LoadProblemComponent, RouterLink, WeekMealComponent, WeekShoppingComponent],
  selector: 'menu-week',
  templateUrl: './week.component.html',
})
export class WeekComponent {
  private readonly document = inject(DOCUMENT);
  private readonly now = inject(CLOCK);
  private readonly page = inject(DestroyRef);
  private readonly plans = inject(PlanService);
  private readonly recipes = inject(RecipeService);
  private readonly router = inject(Router);
  private readonly params = toSignal(inject(ActivatedRoute).queryParams, { requireSync: true });
  private readonly grid = viewChild.required<ElementRef<HTMLElement>>('grid');
  private readonly keepPlace = placeKeeper(() => this.grid().nativeElement);

  /** Now, as the page last saw it: a page left open overnight moves on when it comes back into view. */
  private readonly moment = signal(this.now());
  private readonly today = computed(() => romeDayOf(this.moment()));
  /** The first day of the week that is open: the one the address asks for, or this week's. */
  private readonly monday = computed(() => {
    const { dal } = this.params();
    return mondayOf(typeof dal === 'string' && isDay(dal) ? dal : this.today());
  });
  /** The plan of that week, once it is known. */
  private readonly plan = computed(() => answerOf(this.plans.week()));

  /** What the week is called, and the ones around it. */
  protected readonly week = computed(() => ({
    label: weekLabelOf(this.monday()),
    before: addDays(this.monday(), -CONSTANTS.WEEK_DAYS),
    after: addDays(this.monday(), CONSTANTS.WEEK_DAYS),
    isThis: this.monday() === mondayOf(this.today()),
  }));
  /** Its days: the plan fills them when it arrives. */
  protected readonly days = computed(() => weekDaysOf(this.monday(), this.plan(), this.today()));
  /** The week as a whole, once it is known: what is still to cook, to buy for, its proteins and its cuisines. */
  protected readonly summary = computed(() => {
    const plan = this.plan();
    return (
      plan && {
        toBuy: recipesToBuyOf(plan, this.moment()),
        proteins: proteinRowsOf(plan.proteins),
        cuisines: cuisinesOf(plan),
      }
    );
  });
  /** Whether an answer is on its way. */
  protected readonly isLoading = computed(() => this.plans.week().loading);
  /** Why the week did not load, or did not come up to date: then the one that is there stays. */
  protected readonly problem = computed(() => this.plans.week().problem);
  /** Whether the week is there. */
  protected readonly isKnown = computed(() => this.plan() !== undefined);

  private readonly pickedOnce = signal<MealCard | undefined>(undefined);
  /** The meal being moved: as the plan has it now, when its week is open, and as it was picked when it is not. */
  private readonly picked = computed(() => {
    const picked = this.pickedOnce();
    const meals = this.days().flatMap(day => day.meals ?? []);
    const card = meals.find(({ path }) => path === picked?.path) ?? picked;
    // Emptied meanwhile, it has nothing to move.
    return card?.main && { card, title: card.main.title };
  });
  /** The recipe to put in the plan, when the page was opened from it. */
  private readonly placed = computed(() => {
    const { ricetta: id } = this.params();
    if (typeof id !== 'string') return undefined;
    const { value } = this.recipes.recipe();
    return { id, title: value?.id === id ? value.title : 'la ricetta' };
  });
  /** What is looking for its place, by its name; nothing when nothing is. */
  protected readonly seeker = computed(() => (this.picked() ?? this.placed())?.title);
  /** Whether a change is on its way. */
  protected readonly isChanging = signal(false);
  /** What the last change did, and how to take it back. */
  protected readonly done = signal<{ text: string; undo?: readonly MealChange[] } | undefined>(undefined);
  /** The last change, when it did not get through: why, and how to try again. */
  protected readonly failed = signal<{ problem: LoadProblem; retry: () => void } | undefined>(undefined);

  constructor() {
    holdAppWhile(() => [this.pickedOnce(), this.done()?.undo, this.failed()].some(kept => kept !== undefined));
    effect(() => {
      const monday = this.monday();
      untracked(() => this.plans.openWeek(monday));
    });
    effect(() => {
      const id = this.placed()?.id;
      untracked(() => {
        if (id !== undefined && this.recipes.recipe().value?.id !== id) this.recipes.openRecipe(id);
      });
    });
  }

  /** Brings the week up to date when the page, the window or the network comes back: Claude changes the plan too. */
  protected refresh(): void {
    if (this.document.visibilityState !== 'visible') return;
    this.moment.set(this.now());
    this.plans.openWeek(this.monday());
  }

  /**
   * Tells the meal being moved from the others.
   *
   * @param meal - a meal.
   * @returns whether it is that one.
   */
  protected isPicked(meal: MealCard): boolean {
    return meal.path === this.picked()?.card.path;
  }

  /**
   * Picks a meal to move, or leaves it where it is.
   *
   * @param meal - the meal.
   */
  protected pick(meal: MealCard): void {
    this.done.set(undefined);
    this.failed.set(undefined);
    this.pickedOnce.set(this.isPicked(meal) ? undefined : meal);
  }

  /** Stops looking for a place: everything stays as it is. */
  protected cancel(): void {
    if (this.seeker() === undefined) return;
    this.failed.set(undefined);
    this.pickedOnce.set(undefined);
    this.forgetRecipe();
    this.keepPlace();
  }

  /**
   * Puts what was looking for its place in a meal: a meal that moves leaves its own place to what was there.
   *
   * @param target - the meal.
   */
  protected choose(target: MealCard): void {
    const [picked, placed] = [this.picked(), this.placed()];
    if (picked) {
      void this.change([mealChangeOf(target, picked.card), mealChangeOf(picked.card, target)], {
        text: placedTextOf(picked.title, target, true),
        undo: [target, picked.card].map(card => mealChangeOf(card, card)),
      });
    } else if (placed) {
      void this.change([{ day: target.day, meal: target.meal, recipes: [placed.id] }], {
        text: placedTextOf(placed.title, target, false),
        undo: [mealChangeOf(target, target)],
      });
    }
  }

  /**
   * Takes the last change back.
   *
   * @param meals - what the meals were before it.
   */
  protected undo(meals: readonly MealChange[]): void {
    void this.change(meals, { text: 'Tutto come prima' });
  }

  /**
   * Makes a change, one at a time. Whoever leaves the page while it is on its way stays where they have gone.
   *
   * @param meals - what the meals are from now on.
   * @param done - what to say once it is made, and how to take it back.
   */
  private async change(
    meals: readonly MealChange[],
    done: { text: string; undo?: readonly MealChange[] },
  ): Promise<void> {
    if (this.isChanging()) return;
    this.isChanging.set(true);
    const problem = await this.plans.change(meals, this.monday());
    if (this.page.destroyed) return;
    this.isChanging.set(false);
    this.failed.set(problem && { problem, retry: (): void => void this.change(meals, done) });
    if (!problem) {
      this.done.set(done);
      this.pickedOnce.set(undefined);
      this.forgetRecipe();
    }
    this.keepPlace();
  }

  /** Takes the recipe looking for its place out of the address, if there is one: going back does not look for it again. */
  private forgetRecipe(): void {
    if (!this.placed()) return;
    void this.router.navigate(['/settimana'], {
      queryParams: { ricetta: null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
      scroll: 'manual',
    });
  }
}
