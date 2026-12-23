import {
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  computed,
  input,
  output,
  viewChildren,
} from '@angular/core';
import { stepGroupsOf } from '@helpers';
import type { RecipeStep } from '@models';
import { HeatLevelComponent } from '../heat-level/heat-level.component';
import { IconComponent } from '../icon/icon.component';

/**
 * The steps of a recipe, each with its heat, its time and the sign that says to go on (C1), and a box to tick once it is
 * done. The one to do now stands out.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  imports: [HeatLevelComponent, IconComponent],
  selector: 'menu-recipe-steps',
  templateUrl: './recipe-steps.component.html',
})
export class RecipeStepsComponent {
  /** The steps, in order. */
  readonly steps = input.required<readonly RecipeStep[]>();
  /** The numbers of the steps done, from 1. */
  readonly done = input.required<readonly number[]>();
  /** The person ticks a step, or takes the tick off: its number. */
  readonly toggleStep = output<number>();
  /** The person starts again from the first step. */
  readonly restart = output();

  /** The steps by part of the recipe. */
  protected readonly groups = computed(() => stepGroupsOf(this.steps(), this.done()));
  private readonly checks = viewChildren<ElementRef<HTMLElement>>('check');

  /** Starts again, from the first step: the button just pressed goes away, and it is at the bottom of the page. */
  protected startAgain(): void {
    this.restart.emit();
    this.checks()[0]?.nativeElement.focus();
  }
}
