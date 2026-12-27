import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  type ElementRef,
  booleanAttribute,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { CONSTANTS } from '@constants';
import { dayLabelOf, holdAppWhile, placeKeeper } from '@helpers';
import type { Outcome, OutcomeSave, Rating, RecipeSummary } from '@models';
import { OutcomeService } from '@services';
import { LoadProblemComponent } from '../load-problem/load-problem.component';

/**
 * Says how a recipe turned out on a day (E1). A press on a rating saves it, with the words typed until then, and one on
 * the rating that is there takes it back; the words typed later have a button of their own.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  imports: [LoadProblemComponent],
  selector: 'menu-outcome-form',
  templateUrl: './outcome-form.component.html',
})
export class OutcomeFormComponent {
  /** The recipe. */
  readonly recipe = input.required<RecipeSummary>();
  /** The day it was made, as `YYYY-MM-DD`. */
  readonly day = input.required<string>();
  /** How it turned out that day, as the api has it; nothing until somebody says so. */
  readonly outcome = input<Outcome>();
  /** Whether the ratings are enough here, without the words. */
  readonly short = input(false, { transform: booleanAttribute });

  private readonly outcomes = inject(OutcomeService);
  private readonly page = inject(DestroyRef);
  private readonly form = viewChild.required<ElementRef<HTMLElement>>('form');
  private readonly keepPlace = placeKeeper(() => this.form().nativeElement);

  /** The ratings to choose from, and what they are called. */
  protected readonly ratings = CONSTANTS.RATINGS;
  protected readonly labels = CONSTANTS.RATING_LABELS;

  /** What was said last, until the api has it: on its way, or stopped by a problem. */
  private readonly saying = signal<OutcomeSave | undefined>(undefined);
  /** Whether it is on its way. */
  protected readonly isSaving = computed(() => this.saying() !== undefined && this.saying()?.problem === undefined);
  /** What did not get through, in words: they name its day, when the person has gone to another one. */
  protected readonly failed = computed(() => {
    const saying = this.saying();
    if (!saying?.problem) return undefined;
    const consequence = saying.day === this.day() ? 'non l’ho segnato' : `non ho segnato ${dayLabelOf(saying.day)}`;
    return { ...saying, problem: saying.problem, consequence };
  });
  /** The rating to show as pressed: the one on its way, or the one the api has. */
  protected readonly rating = computed(() => {
    const saying = this.saying();
    return this.isSaving() && saying?.day === this.day() ? saying.change?.rating : this.outcome()?.rating;
  });

  /**
   * The words being typed; nothing while they are the ones the api has. They follow the person to another day, unless
   * that one has something of its own.
   */
  protected readonly typed = linkedSignal<string, string | undefined>({
    source: () => this.day(),
    computation: (_day, previous) => (untracked(this.outcome) ? undefined : previous?.value),
  });
  /** The words to show. */
  protected readonly words = computed(() => this.typed() ?? this.outcome()?.note ?? '');
  /** Whether they are not saved yet. */
  protected readonly hasNewWords = computed(() => this.words().trim() !== (this.outcome()?.note ?? ''));
  /** The day of the last change that got through. */
  private readonly savedDay = signal<string | undefined>(undefined);
  /** Whether everything said of this day has just been saved. */
  protected readonly isSaved = computed(
    () => this.savedDay() === this.day() && this.outcome() !== undefined && !this.hasNewWords() && !this.isSaving(),
  );

  constructor() {
    holdAppWhile(() => this.hasNewWords() || this.saying() !== undefined);
  }

  /**
   * Gives a rating, or takes it back when it is the one that is there.
   *
   * @param rating - the rating.
   */
  protected choose(rating: Rating): void {
    if (rating !== this.outcome()?.rating) return this.save(rating);
    // The api forgets the words too: they stay here, for the rating that may come next.
    if (!this.isSaving()) this.typed.set(this.words());
    void this.send({ day: this.day() });
  }

  /**
   * Saves a rating with the words as they are now.
   *
   * @param rating - the rating.
   */
  protected save(rating: Rating): void {
    void this.send({ day: this.day(), change: { rating, note: this.words().trim() || undefined } });
  }

  /**
   * Sends what was said, one thing at a time. Whoever leaves the page while it is on its way stays where they have gone.
   *
   * @param saying - what was said.
   */
  protected async send({ day, change }: OutcomeSave): Promise<void> {
    if (this.isSaving()) return;
    this.saying.set({ day, change });
    const problem = await this.outcomes.save(this.recipe().id, { day, change });
    if (this.page.destroyed) return;
    this.saying.set(problem && { day, change, problem });
    if (!problem) {
      this.savedDay.set(day);
      // The ones typed while these were on their way are still to save.
      if (change && this.typed()?.trim() === (change.note ?? '')) this.typed.set(undefined);
    }
    this.keepPlace();
  }
}
