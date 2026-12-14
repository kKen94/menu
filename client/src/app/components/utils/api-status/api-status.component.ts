import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { HealthService } from '@services';

/**
 * The notice that the api does not answer, over the page. Its live region is always there, so a screen reader reads the
 * notice when it appears.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'menu-api-status',
  templateUrl: './api-status.component.html',
})
export class ApiStatusComponent {
  private readonly health = inject(HealthService);

  /** Whether the api failed to answer. */
  protected readonly down = computed(() => this.health.status() === 'down');
}
