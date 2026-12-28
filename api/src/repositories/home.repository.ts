import { homeWebhooks } from '@db';
import { deps } from '@deps';

/** Keeps where Home Assistant hears of the timers: one address, when there is one. */
export class HomeRepository {
  /**
   * @returns the address of its webhook, or nothing when it is not connected.
   */
  async webhook(): Promise<string | undefined> {
    const [webhook] = await deps().database.select({ address: homeWebhooks.address }).from(homeWebhooks);
    return webhook?.address;
  }

  /**
   * Remembers the address of its webhook, in place of the one there was.
   *
   * @param address - the address, already checked by the service.
   */
  async putWebhook(address: string): Promise<void> {
    await deps()
      .database.insert(homeWebhooks)
      .values({ address })
      .onConflictDoUpdate({ target: homeWebhooks.id, set: { address } });
  }

  /** Forgets it; when there is none, nothing changes. */
  async removeWebhook(): Promise<void> {
    await deps().database.delete(homeWebhooks);
  }
}

/** The instance the services use. */
export const homeRepository = new HomeRepository();
