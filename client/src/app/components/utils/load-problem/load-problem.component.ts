import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, booleanAttribute, computed, inject, input, output } from '@angular/core';
import { Router } from '@angular/router';
import { CONSTANTS } from '@constants';
import { fromServer } from '@helpers';
import type { LoadProblem } from '@models';

/**
 * What a page says when something does not load: why, and the way out. For a login that has expired the way out is this
 * same page, asked again to the server: the login answers first, and comes back here.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet],
  selector: 'menu-load-problem',
  templateUrl: './load-problem.component.html',
})
export class LoadProblemComponent {
  private readonly router = inject(Router);

  /** Why it did not load. */
  readonly problem = input.required<LoadProblem>();
  /** Whether it is being tried again now. */
  readonly retrying = input(false);
  /** Whether the page still shows what it had before: then a line is enough. */
  readonly stale = input(false, { transform: booleanAttribute });
  /** What it means for the person, which that line says after the problem. */
  readonly consequence = input('vedi l’ultima versione caricata');
  /** The person asks to try again. */
  readonly retry = output();

  /** The words for the problem. */
  protected readonly words = computed(() => CONSTANTS.LOAD_PROBLEMS[this.problem()]);
  /** The address of the page, with its filters, for the server to give it. */
  protected readonly here = computed(() => fromServer(this.router.lastSuccessfulNavigation()?.finalUrl?.toString()));

  /** Tries again, unless it already is. */
  protected tryAgain(): void {
    if (!this.retrying()) this.retry.emit();
  }
}
