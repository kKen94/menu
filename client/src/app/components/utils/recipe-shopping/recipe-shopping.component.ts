import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  type ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { keepPlace } from '@helpers';
import type { LoadProblem } from '@models';
import { ShoppingService } from '@services';
import { IconComponent } from '../icon/icon.component';
import { LoadProblemComponent } from '../load-problem/load-problem.component';

/** Puts the ingredients of a recipe in the shopping list, for the servings chosen, and says when they are there (P3). */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block', '(document:visibilitychange)': 'refresh()', '(window:online)': 'refresh()' },
  imports: [IconComponent, LoadProblemComponent, RouterLink],
  selector: 'menu-recipe-shopping',
  templateUrl: './recipe-shopping.component.html',
})
export class RecipeShoppingComponent {
  /** The recipe's id. */
  readonly id = input.required<string>();
  /** The servings chosen. */
  readonly servings = input.required<number>();

  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly shopping = inject(ShoppingService);
  private readonly buttons = viewChild.required<ElementRef<HTMLElement>>('buttons');

  /** How many servings the list has the recipe for; nothing when it is not there. */
  protected readonly listed = computed(
    () => this.shopping.items()?.find(({ recipe }) => recipe?.id === this.id())?.recipe?.servings,
  );
  /** Whether a change is on its way. */
  protected readonly isChanging = signal(false);
  /** The last change, when it did not get through: why, and what to try again. */
  protected readonly failed = signal<
    { problem: LoadProblem; change: () => Promise<LoadProblem | undefined> } | undefined
  >(undefined);

  constructor() {
    this.shopping.refresh();
  }

  /** Brings the list up to date when the page, or the network, comes back. */
  protected refresh(): void {
    if (this.document.visibilityState === 'visible') this.shopping.refresh();
  }

  /** Puts the ingredients in the list, or the ones for the servings chosen in place of those that are there. */
  protected add(): void {
    void this.change(() => this.shopping.addRecipe(this.id(), this.servings()));
  }

  /** Takes them out. */
  protected remove(): void {
    void this.change(() => this.shopping.removeRecipe(this.id()));
  }

  /**
   * Makes a change, one at a time, and keeps the keyboard's place: the button just pressed gives way to others.
   *
   * @param change - makes the change.
   */
  protected async change(change: () => Promise<LoadProblem | undefined>): Promise<void> {
    if (this.isChanging()) return;
    this.isChanging.set(true);
    const problem = await change();
    this.failed.set(problem && { problem, change });
    this.isChanging.set(false);
    afterNextRender(() => keepPlace(this.buttons().nativeElement), { injector: this.injector });
  }
}
