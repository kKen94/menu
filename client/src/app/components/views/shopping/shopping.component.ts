import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  type ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconComponent, LoadProblemComponent, ShoppingAddComponent, ShoppingRowsComponent } from '@components';
import { CONSTANTS } from '@constants';
import { keepPlace, shoppingAtHomeOf, shoppingGroupsOf, shoppingProgressOf } from '@helpers';
import type { LoadProblem, ShoppingRow } from '@models';
import { ShoppingService } from '@services';

/**
 * Spesa: what to buy, by place, to tick in the shop, where there may be no network. What is usually at home is apart, to
 * be checked before going: what is missing there goes among the things to buy.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:visibilitychange)': 'refresh()', '(window:online)': 'refresh()' },
  imports: [IconComponent, LoadProblemComponent, RouterLink, ShoppingAddComponent, ShoppingRowsComponent],
  selector: 'menu-shopping',
  templateUrl: './shopping.component.html',
})
export class ShoppingComponent {
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly shopping = inject(ShoppingService);
  private readonly list = viewChild.required<ElementRef<HTMLElement>>('list');

  /** The places held while the list loads for the first time. */
  protected readonly places = CONSTANTS.PLACES;
  /** What the page shows of the list; nothing until the list is known. */
  protected readonly view = computed(() => {
    const items = this.shopping.items();
    if (items === undefined) return undefined;
    const [groups, atHome] = [shoppingGroupsOf(items), shoppingAtHomeOf(items)];
    const rows = groups.flatMap(group => group.rows);
    // Nothing is left to buy: what is left of the list can go all together.
    const isDone = rows.every(({ pressed }) => pressed);
    return {
      isEmpty: items.length === 0,
      progress: shoppingProgressOf(rows),
      groups,
      atHome,
      toCheck: atHome.filter(({ pressed }) => !pressed).length,
      isDone,
      canClear: isDone || rows.some(({ pressed }) => pressed),
    };
  });
  /** Whether an answer is on its way. */
  protected readonly isLoading = this.shopping.loading;
  /** Why the list did not come up to date, or the ticks did not go out. */
  protected readonly problem = this.shopping.problem;

  /** Whether what is taken is on its way out. */
  protected readonly isClearing = signal(false);
  /** Why it did not go. */
  protected readonly clearProblem = signal<LoadProblem | undefined>(undefined);

  constructor() {
    this.shopping.refresh();
  }

  /** Brings the list up to date when the page, or the network, comes back, and sends the ticks made meanwhile. */
  protected refresh(): void {
    if (this.document.visibilityState === 'visible') this.shopping.refresh();
  }

  /**
   * Ticks something as taken, or takes the tick off.
   *
   * @param row - the thing.
   */
  protected take({ ids, pressed }: ShoppingRow): void {
    this.shopping.setStatus(ids, pressed ? 'to_buy' : 'taken');
  }

  /**
   * Says that something usually at home is missing, or that it is there after all.
   *
   * @param row - the thing.
   */
  protected miss({ ids, pressed }: ShoppingRow): void {
    this.shopping.setStatus(ids, pressed ? 'to_check' : 'to_buy');
  }

  /** Takes out what is taken, and keeps the keyboard's place: the button just pressed goes with it. */
  protected async clear(): Promise<void> {
    if (this.isClearing()) return;
    this.isClearing.set(true);
    this.clearProblem.set(await this.shopping.removeTaken());
    this.isClearing.set(false);
    afterNextRender(() => keepPlace(this.list().nativeElement), { injector: this.injector });
  }
}
