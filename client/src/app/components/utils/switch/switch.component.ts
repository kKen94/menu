import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/** Something that is on or off, to press. What it is and what it does are written beside it, on the page. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block shrink-0' },
  selector: 'menu-switch',
  templateUrl: './switch.component.html',
})
export class SwitchComponent {
  /** Whether it is on. */
  readonly isOn = input.required<boolean>();
  /** The id of the text that names it. */
  readonly name = input.required<string>();
  /** The id of the text that says what it does; of more than one, with a space between them. */
  readonly about = input.required<string>();
  /** The person presses it: whether it is to be on. */
  readonly turn = output<boolean>();
}
