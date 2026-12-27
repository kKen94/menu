import {
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { holdAppWhile, placeKeeper } from '@helpers';
import type { LoadProblem, RecipeToBuy } from '@models';
import { ShoppingService } from '@services';
import { IconComponent } from '../icon/icon.component';
import { LoadProblemComponent } from '../load-problem/load-problem.component';

/**
 * The shopping of a week (P1): the recipes still to cook, each to be bought for or not, and one button that puts what
 * they need in the shopping list. The ones the list already has for as many servings start as not to buy.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  imports: [IconComponent, LoadProblemComponent, RouterLink],
  selector: 'menu-week-shopping',
  templateUrl: './week-shopping.component.html',
})
export class WeekShoppingComponent {
  /** The recipes of the week still to cook. */
  readonly recipes = input.required<readonly RecipeToBuy[]>();

  private readonly shopping = inject(ShoppingService);
  private readonly section = viewChild.required<ElementRef<HTMLElement>>('section');
  private readonly keepPlace = placeKeeper(() => this.section().nativeElement);
  /** What the person has said about each recipe, by its id: it wins over what the list has. */
  private readonly chosen = signal<Readonly<Record<string, boolean>>>({});

  /** The recipes, each with what the shopping list has of it, and whether it is to be bought. */
  protected readonly rows = computed(() => {
    const items = this.shopping.items() ?? [];
    return this.recipes().map(recipe => {
      const listed = items.find(item => item.recipe?.id === recipe.id)?.recipe?.servings;
      return {
        ...recipe,
        listed,
        isListed: listed === recipe.servings,
        pressed: this.chosen()[recipe.id] ?? listed !== recipe.servings,
      };
    });
  });
  /** The ones to buy for. */
  protected readonly wanted = computed(() => this.rows().filter(({ pressed }) => pressed));
  /** Whether what is wanted is on its way to the list. */
  protected readonly isAdding = signal(false);
  /** How many recipes went in the list the last time. */
  protected readonly added = signal(0);
  /** Why they did not. */
  protected readonly problem = signal<LoadProblem | undefined>(undefined);

  constructor() {
    this.shopping.refresh();
    holdAppWhile(() => Object.keys(this.chosen()).length > 0 || this.problem() !== undefined);
  }

  /**
   * Says that a recipe is to be bought for, or that it is not.
   *
   * @param id - the recipe's id.
   * @param pressed - whether it was to be bought for until now.
   */
  protected toggle(id: string, pressed: boolean): void {
    this.chosen.update(chosen => ({ ...chosen, [id]: !pressed }));
  }

  /** Puts the ingredients of the recipes wanted in the shopping list. */
  protected async add(): Promise<void> {
    const recipes = this.wanted().map(({ id, servings }) => ({ id, servings }));
    if (this.isAdding() || recipes.length === 0) return;
    this.isAdding.set(true);
    this.added.set(0);
    const problem = await this.shopping.addRecipes(recipes);
    this.problem.set(problem);
    if (!problem) {
      this.added.set(recipes.length);
      this.chosen.set({});
    }
    this.isAdding.set(false);
    this.keepPlace();
  }
}
