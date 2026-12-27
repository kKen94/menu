import { ChangeDetectionStrategy, Component, type ElementRef, inject, signal, viewChild } from '@angular/core';
import { holdAppWhile } from '@helpers';
import type { LoadProblem } from '@models';
import { ShoppingService } from '@services';
import { LoadProblemComponent } from '../load-problem/load-problem.component';

/**
 * Where the person writes something to buy. The field is free again at once, for the next thing; what does not get through
 * is said by its name, and can be tried again.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  imports: [LoadProblemComponent],
  selector: 'menu-shopping-add',
  templateUrl: './shopping-add.component.html',
})
export class ShoppingAddComponent {
  private readonly shopping = inject(ShoppingService);
  private readonly field = viewChild<ElementRef<HTMLInputElement>>('field');

  /** The things on their way. */
  protected readonly adding = signal<readonly string[]>([]);
  /** The last thing added. */
  protected readonly added = signal('');
  /** The things that did not get through. */
  protected readonly failed = signal<readonly string[]>([]);
  /** Why the last of them did not. */
  protected readonly problem = signal<LoadProblem | undefined>(undefined);

  constructor() {
    holdAppWhile(() => !!this.field()?.nativeElement.value.trim() || this.failed().length > 0);
  }

  /**
   * Adds what is written, and empties the field.
   *
   * @param event - the form's event.
   * @param field - the field.
   */
  protected submit(event: Event, field: HTMLInputElement): void {
    event.preventDefault();
    const name = field.value.trim();
    field.value = '';
    if (name !== '') void this.add(name);
  }

  /** Tries again with what did not get through. */
  protected retry(): void {
    const names = this.failed();
    this.failed.set([]);
    for (const name of names) void this.add(name);
  }

  /**
   * Adds something to buy.
   *
   * @param name - what to buy.
   */
  private async add(name: string): Promise<void> {
    this.adding.update(names => [...names, name]);
    const problem = await this.shopping.add(name);
    this.adding.update(names => names.toSpliced(names.indexOf(name), 1));
    if (problem) {
      this.problem.set(problem);
      this.failed.update(names => [...names, name]);
    } else this.added.set(name);
  }
}
