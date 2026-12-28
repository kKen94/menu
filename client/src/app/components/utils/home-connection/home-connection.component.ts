import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { CONSTANTS } from '@constants';
import { holdAppWhile, placeKeeper } from '@helpers';
import type { HomeProblem } from '@models';
import { HomeService } from '@services';
import { IconComponent } from '../icon/icon.component';
import { LoadProblemComponent } from '../load-problem/load-problem.component';

/**
 * Connects Home Assistant, or disconnects it (ADR 0024). The address of its webhook goes to the api and does not come
 * back: once it is connected, the page says that alone.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'grid justify-items-start gap-2.5 outline-none',
    tabindex: '-1',
    '(document:visibilitychange)': 'refresh()',
    '(window:online)': 'refresh()',
  },
  imports: [IconComponent, LoadProblemComponent],
  selector: 'menu-home-connection',
  templateUrl: './home-connection.component.html',
})
export class HomeConnectionComponent {
  private readonly homes = inject(HomeService);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly field = viewChild<ElementRef<HTMLInputElement>>('field');
  private readonly keepPlace = placeKeeper(() => this.element);

  /** How it is connected, step by step. */
  protected readonly guide = CONSTANTS.HOME_GUIDE_URL;
  /** What the api says of it. */
  protected readonly home = this.homes.home;
  /** Whether it is being connected, or disconnected. */
  protected readonly isBusy = signal(false);
  /** Why it was not. */
  protected readonly problem = signal<HomeProblem | undefined>(undefined);
  /** Whether nobody answered from the address in the field. */
  protected readonly isRefused = computed(() => this.problem() === 'no_receipt');
  /** Why it was not, when it is the api that was not reached. */
  protected readonly loadProblem = computed(() => {
    const problem = this.problem();
    return problem === 'no_receipt' ? undefined : problem;
  });

  constructor() {
    holdAppWhile(() => !!this.field()?.nativeElement.value.trim());
    this.homes.refresh();
  }

  /** Asks the api again whether it is connected, when the page, or the network, comes back. */
  protected refresh(): void {
    if (this.element.ownerDocument.visibilityState === 'visible') this.homes.refresh();
  }

  /**
   * Connects it.
   *
   * @param event - the form's event.
   * @param field - the field with the address.
   */
  protected async connect(event: Event, field: HTMLInputElement): Promise<void> {
    event.preventDefault();
    const webhook = field.value.trim();
    if (webhook === '') field.focus();
    else await this.change(() => this.homes.connect(webhook));
  }

  /** Disconnects it. */
  protected async disconnect(): Promise<void> {
    await this.change(() => this.homes.disconnect());
  }

  /**
   * Makes a change, one at a time, and says how it went.
   *
   * @param change - makes it, and gives what went wrong.
   */
  private async change(change: () => Promise<HomeProblem | undefined>): Promise<void> {
    if (this.isBusy()) return;
    this.isBusy.set(true);
    this.problem.set(undefined);
    this.problem.set(await change());
    this.isBusy.set(false);
    this.keepPlace();
  }
}
