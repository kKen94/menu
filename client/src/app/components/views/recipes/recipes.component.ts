import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  type ElementRef,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { FilterRowComponent, IconComponent, LoadProblemComponent, RecipeCardComponent } from '@components';
import { CONSTANTS } from '@constants';
import { filterRowsOf, recipeFiltersOf, recipeQueryOf } from '@helpers';
import type { RecipeQuery } from '@models';
import { RecipeService } from '@services';

/**
 * Ricette: the recipe book, with a search and the filters. The page's address holds them, so going back from a recipe,
 * or opening a saved address, finds the same list.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:visibilitychange)': 'refresh()', '(window:online)': 'refresh()' },
  imports: [FilterRowComponent, IconComponent, LoadProblemComponent, RecipeCardComponent],
  selector: 'menu-recipes',
  templateUrl: './recipes.component.html',
})
export class RecipesComponent {
  private readonly document = inject(DOCUMENT);
  private readonly recipes = inject(RecipeService);
  private readonly router = inject(Router);
  private readonly params = toSignal(inject(ActivatedRoute).queryParams, { requireSync: true });
  private readonly results = viewChild.required<ElementRef<HTMLElement>>('results');

  /** The filters in use: the address's, and at once the ones just chosen, before the address follows. */
  protected readonly query = linkedSignal(() => recipeQueryOf(this.params()));
  /** The text being typed in the search; nothing when nobody is typing there. */
  private readonly typed = signal<string | undefined>(undefined);
  /** What the search field shows: what is being typed, as it is, or the words in use. */
  protected readonly searchText = computed(() => this.typed() ?? this.query().cerca ?? '');
  /** Whether any filter is in use. */
  protected readonly isFiltered = computed(() => Object.keys(this.query()).length > 0);

  /** The places held while the first list loads. */
  protected readonly places = CONSTANTS.PLACES;
  /** The list, as far as it has loaded. */
  protected readonly list = this.recipes.list;
  private readonly book = computed(() => this.list().value);
  /** The filters and their choices. */
  protected readonly rows = computed(() => filterRowsOf(this.query(), this.book()?.cuisines, this.book()?.tags));
  /** The recipes to show: the ones of the filters before stay until the new ones arrive, or fail to. */
  protected readonly found = computed(() =>
    this.list().answered || !this.list().problem ? this.book()?.recipes : undefined,
  );
  /** Whether the recipes shown are still the ones of the filters before. */
  protected readonly isOld = computed(() => this.list().loading && !this.list().answered);
  /** Whether the list is about to change: an answer is on its way, or the search has not been asked yet. */
  protected readonly isWaiting = computed(
    () => this.list().loading || (this.typed()?.trim() ?? this.query().cerca ?? '') !== (this.query().cerca ?? ''),
  );

  constructor() {
    const filters = computed(() => recipeFiltersOf(this.query()), {
      equal: (one, other) => JSON.stringify(one) === JSON.stringify(other),
    });
    effect(() => {
      const wanted = filters();
      untracked(() => this.recipes.openList(wanted));
    });
    effect(onCleanup => {
      if (this.typed() === undefined) return;
      const timer = setTimeout(() => this.search(), CONSTANTS.SEARCH_WAIT_MS);
      onCleanup(() => clearTimeout(timer));
    });
  }

  /** Brings the list up to date when the page, or the network, comes back: a recipe may have been written meanwhile. */
  protected refresh(): void {
    if (this.document.visibilityState === 'visible') this.recipes.openList(recipeFiltersOf(this.query()));
  }

  /**
   * Follows the typing in the search, which is asked for when it pauses.
   *
   * @param event - the field's event.
   */
  protected type(event: Event): void {
    this.typed.set((event.target as HTMLInputElement).value);
  }

  /** Asks for what is typed, without waiting for a pause: when the field is left, it shows the words in use. */
  protected leaveSearch(): void {
    this.search();
    this.typed.set(undefined);
  }

  /**
   * Goes to the results when the search is sent: on a phone it puts the keyboard away, which covers them.
   *
   * @param event - the form's event.
   */
  protected submit(event: Event): void {
    event.preventDefault();
    this.goToResults();
  }

  /**
   * Turns a filter on, or off.
   *
   * @param param - the filter's name in the address.
   * @param value - its value; empty to turn it off.
   */
  protected choose(param: keyof RecipeQuery, value: string): void {
    this.use(recipeQueryOf({ ...this.query(), [param]: value }));
  }

  /** Turns every filter off, the search too. */
  protected clear(): void {
    this.typed.set(undefined);
    this.use({});
    this.goToResults();
  }

  /** Asks for the words typed, if they are not the ones in use already. */
  private search(): void {
    const words = this.typed()?.trim();
    if (words !== undefined && words !== (this.query().cerca ?? '')) this.choose('cerca', words);
  }

  /**
   * Uses other filters, and writes them in the address: in place of the ones before, so going back leaves the page
   * instead of taking the filters off one by one.
   *
   * @param query - the filters.
   */
  private use(query: RecipeQuery): void {
    this.query.set(query);
    void this.router.navigate(['/ricette'], { queryParams: query, replaceUrl: true, scroll: 'manual' });
  }

  /** Moves the keyboard's place to the results: the button just pressed may be gone. */
  private goToResults(): void {
    this.results().nativeElement.focus({ preventScroll: true });
  }
}
