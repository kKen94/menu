import { ChangeDetectionStrategy, Component, DOCUMENT, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { fromEvent, map, startWith } from 'rxjs';
import { CLOCK, dayLabelOf, romeDayOf } from '@helpers';

/** Oggi: the day's meals. For now, the day. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'menu-today',
  templateUrl: './today.component.html',
})
export class TodayComponent {
  private readonly now = inject(CLOCK);

  /** Today, in Rome. Worked out again whenever the page comes back into view: a phone left on it overnight moves on. */
  protected readonly day = toSignal(
    fromEvent(inject(DOCUMENT), 'visibilitychange').pipe(
      startWith(null),
      map(() => dayLabelOf(romeDayOf(this.now()))),
    ),
    { requireSync: true },
  );
}
