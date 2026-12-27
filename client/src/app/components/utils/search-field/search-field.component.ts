import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { IconComponent } from '../icon/icon.component';

/** A field to search the recipes: what the page does with the words is its own. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  imports: [IconComponent],
  selector: 'menu-search-field',
  templateUrl: './search-field.component.html',
})
export class SearchFieldComponent {
  /** What it searches, for whoever does not see the drawing. */
  readonly label = input.required<string>();
  /** The words it shows. */
  readonly words = input.required<string>();

  /** The person types: the words, as they are now. */
  readonly typed = output<string>();
  /** The person leaves the field. */
  readonly left = output();
  /** The person sends the search. */
  readonly sent = output();

  /**
   * Says what the field holds now.
   *
   * @param event - the field's event.
   */
  protected type(event: Event): void {
    this.typed.emit((event.target as HTMLInputElement).value);
  }

  /**
   * Sends the search, and keeps the page where it is.
   *
   * @param event - the form's event.
   */
  protected send(event: Event): void {
    event.preventDefault();
    this.sent.emit();
  }
}
