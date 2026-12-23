import {
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  afterRenderEffect,
  computed,
  input,
  output,
  viewChild,
} from '@angular/core';
import { revealPressed } from '@helpers';
import type { Choice } from '@models';

/**
 * A filter: its name and its choices, one of them on. Pressing the one that is on takes the filter off. On a phone the
 * choices are a strip that scrolls sideways; on a wide screen they go on more lines, because a mouse scrolls down.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'menu-filter-row',
  templateUrl: './filter-row.component.html',
})
export class FilterRowComponent {
  /** The filter's name. */
  readonly label = input.required<string>();
  /** The choices, the one that filters nothing first, with an empty value. */
  readonly choices = input.required<readonly Choice[]>();
  /** The value of the choice that is on; empty when the filter is off. */
  readonly chosen = input('');
  /** The value the person chose; empty when they took the filter off. */
  readonly choose = output<string>();

  private readonly strip = viewChild.required<ElementRef<HTMLElement>>('strip');
  /** Whether the choice that is on is among the choices: those that come from the api arrive after the page. */
  private readonly isOffered = computed(() => this.choices().some(({ value }) => value === this.chosen()));

  constructor() {
    // Opened with a filter already on, as when going back, the page shows which one. After that the strip is the
    // person's: only another choice moves it, and one that was just pressed is in view.
    afterRenderEffect(() => {
      if (this.chosen() !== '' && this.isOffered()) revealPressed(this.strip().nativeElement);
    });
  }
}
