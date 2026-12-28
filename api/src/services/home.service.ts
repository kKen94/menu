import { randomUUID } from 'node:crypto';
import { CONSTANTS } from '@constants';
import { causesOf, homeWebhookProblems, logger, refuseProblems } from '@helpers';
import { homeIntegration } from '@integrations';
import { type HomeAnswer, type HomeEvent, NotFoundError } from '@models';
import { homeRepository } from '@repositories';

/**
 * Home Assistant, which can show the timers on a phone and ring when they end (C3, ADR 0024). Its webhooks answer the same
 * whether somebody listens or not, so it has done something only when it says so: with a receipt, in time.
 */
export class HomeService {
  /** What each receipt still to come is waited for with, by its id. */
  readonly #receipts = new Map<string, () => void>();

  /**
   * @returns whether there is a Home Assistant to tell of the timers.
   */
  async isConnected(): Promise<boolean> {
    return (await homeRepository.webhook()) !== undefined;
  }

  /**
   * Connects it, once it has answered through its webhook: an address nobody answers from is not kept.
   *
   * @param webhook - the address of the webhook.
   * @throws BadRequestError when it is not a webhook's, or gets no receipt: then nothing changes.
   */
  async connect(webhook: string): Promise<void> {
    refuseProblems(homeWebhookProblems(webhook));
    if (!(await this.#deliver(webhook, { event: 'connected' }))) {
      const seconds = CONSTANTS.HOME.PATIENCE_MS / 1000;
      refuseProblems([{ field: 'webhook', problem: `got no receipt from Home Assistant in ${seconds} seconds` }]);
    }
    await homeRepository.putWebhook(webhook);
  }

  /** Disconnects it: from now on the notifications of the api ring by themselves. */
  async disconnect(): Promise<void> {
    await homeRepository.removeWebhook();
  }

  /**
   * Tells it what has happened to a timer.
   *
   * @param event - what happened.
   * @returns whether it did what the event asks for, or there is nobody to do it.
   */
  async tell(event: HomeEvent): Promise<HomeAnswer> {
    const webhook = await homeRepository.webhook();
    if (webhook === undefined) return 'not_connected';
    return (await this.#deliver(webhook, event)) ? 'taken' : 'no_answer';
  }

  /**
   * Takes a receipt.
   *
   * @param receipt - the one that came with an event.
   * @throws NotFoundError when nothing waits for it: it was never sent, or it comes too late.
   */
  receive(receipt: string): void {
    const received = this.#receipts.get(receipt);
    if (!received) throw new NotFoundError('Nothing waits for this receipt: it comes too late, or was never sent');
    received();
  }

  /**
   * @param webhook - where to write.
   * @param event - what to say.
   * @returns whether the receipt came in time; when it did not, the log says why.
   */
  async #deliver(webhook: string, event: HomeEvent): Promise<boolean> {
    const receipt = randomUUID();
    const { promise: isTaken, resolve } = Promise.withResolvers<boolean>();
    const patience = setTimeout(resolve, CONSTANTS.HOME.PATIENCE_MS, false);
    this.#receipts.set(receipt, () => resolve(true));
    try {
      await homeIntegration.send(webhook, event, receipt);
      if (await isTaken) return true;
      logger.warn(
        `Home Assistant sent no receipt for ${event.event}: is its automation on, and can it reach this api?`,
      );
    } catch (error: unknown) {
      logger.warn(`Home Assistant could not be told of ${event.event}`, { reason: String(error), ...causesOf(error) });
    } finally {
      clearTimeout(patience);
      this.#receipts.delete(receipt);
    }
    return false;
  }
}

/** The instance the controllers and the alarms use. */
export const homeService = new HomeService();
