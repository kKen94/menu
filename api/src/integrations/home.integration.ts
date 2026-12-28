import { CONSTANTS } from '@constants';
import type { HomeEvent } from '@models';

/** Writes to Home Assistant, through one of its webhooks (ADR 0024). */
export class HomeIntegration {
  /**
   * Tells it something. That it took the request says little: it answers the same when nobody there listens to that
   * webhook, so what it does with it comes back as a receipt.
   *
   * @param webhook - the address of the webhook, which the service has checked.
   * @param event - what happened.
   * @param receipt - what it is to send back once it is done.
   * @throws Error when it cannot be reached, or refuses: it says why, and never the address.
   */
  async send(webhook: string, event: HomeEvent, receipt: string): Promise<void> {
    const response = await fetch(webhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...event, receipt }),
      redirect: 'error',
      signal: AbortSignal.timeout(CONSTANTS.HOME.PATIENCE_MS),
    });
    await response.arrayBuffer();
    if (!response.ok) throw new Error(`${new URL(webhook).host} answered ${response.status}`);
  }
}

/** The instance the services use. */
export const homeIntegration = new HomeIntegration();
