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
import { CONSTANTS } from '@constants';
import { CLOCK, holdAppWhile, isDay, outcomeDayOf, outcomeRowOf, revealWhenAsked, romeDayOf } from '@helpers';
import type { Recipe } from '@models';
import { OutcomeFormComponent } from '../outcome-form/outcome-form.component';
import { RatingComponent } from '../rating/rating.component';

/** How a recipe turned out, each day it was made (R5), and the place to say it for one of them: today, to begin with. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block outline-none',
    tabindex: '-1',
    '(document:visibilitychange)': 'refresh()',
    '(window:focus)': 'refresh()',
  },
  imports: [OutcomeFormComponent, RatingComponent],
  selector: 'menu-recipe-outcomes',
  templateUrl: './recipe-outcomes.component.html',
})
export class RecipeOutcomesComponent {
  /** The recipe. */
  readonly recipe = input.required<Recipe>();
  /** The day to begin with, as the page's address has it, which anybody can write. */
  readonly from = input<unknown>();

  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly now = inject(CLOCK);
  private readonly top = viewChild.required<ElementRef<HTMLElement>>('top');

  /** Now, as the page last saw it: one left open overnight moves on when it comes back into view. */
  private readonly moment = signal(this.now());
  protected readonly today = computed(() => romeDayOf(this.moment()));
  /** The first day the field takes. */
  protected readonly firstDay = CONSTANTS.FIRST_DAY;
  /** The day the person has chosen. */
  private readonly chosen = signal<string | undefined>(undefined);
  /** The day to say something of. */
  protected readonly day = computed(() => this.chosen() ?? outcomeDayOf(this.from(), this.today()));
  /** What was said of it already. */
  protected readonly outcome = computed(() => this.recipe().outcomes.find(({ day }) => day === this.day()));
  /** Every outcome, the last day first. */
  protected readonly rows = computed(() => this.recipe().outcomes.map(outcome => outcomeRowOf(outcome, this.today())));

  constructor() {
    revealWhenAsked(CONSTANTS.OUTCOMES_ANCHOR);
    holdAppWhile(() => this.chosen() !== undefined);
  }

  /** Reads the clock again when the page comes back into view. */
  protected refresh(): void {
    if (this.document.visibilityState === 'visible') this.moment.set(this.now());
  }

  /**
   * Takes the day in the field, once it is one that can be: while it is being typed it is not yet.
   *
   * @param field - the field.
   */
  protected pick({ value, validity }: HTMLInputElement): void {
    if (validity.valid && isDay(value)) this.chosen.set(value);
  }

  /**
   * Puts the day in use back in the field, when it is left with something else in it.
   *
   * @param field - the field.
   */
  protected leave(field: HTMLInputElement): void {
    field.value = this.day();
  }

  /**
   * Goes back to a day, to correct what was said of it: the place to do it can be far up.
   *
   * @param day - the day.
   */
  protected edit(day: string): void {
    this.chosen.set(day);
    const show = (): void => {
      const { nativeElement: top } = this.top();
      top.scrollIntoView({ block: 'nearest' });
      top.focus({ preventScroll: true });
    };
    afterNextRender(show, { injector: this.injector });
  }
}
