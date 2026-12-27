import { eq, sql } from 'drizzle-orm';
import { pushDevices, pushKeys } from '@db';
import { deps } from '@deps';
import type { PushDevice, PushKeys } from '@models';

/** Keeps the devices that want the notifications, and the keys the api signs them with. */
export class PushRepository {
  /**
   * @returns every device.
   */
  async devices(): Promise<PushDevice[]> {
    const { endpoint, p256dh, auth, origin } = pushDevices;
    return deps().database.select({ endpoint, p256dh, auth, origin }).from(pushDevices);
  }

  /**
   * Remembers a device; one it knows already, with what its browser says now.
   *
   * @param device - the device, already checked by the service.
   */
  async putDevice({ endpoint, ...device }: PushDevice): Promise<void> {
    await deps()
      .database.insert(pushDevices)
      .values({ endpoint, ...device })
      .onConflictDoUpdate({ target: pushDevices.endpoint, set: device });
  }

  /**
   * Forgets a device.
   *
   * @param endpoint - its address.
   */
  async removeDevice(endpoint: string): Promise<void> {
    await deps().database.delete(pushDevices).where(eq(pushDevices.endpoint, endpoint));
  }

  /**
   * @returns the api's keys, or nothing when it has none yet.
   */
  async keys(): Promise<PushKeys | undefined> {
    const { publicKey, privateKey } = pushKeys;
    const [keys] = await deps().database.select({ publicKey, privateKey }).from(pushKeys);
    return keys;
  }

  /**
   * Saves the api's keys, unless somebody has just saved some: then those stay, since a device may have them already.
   *
   * @param keys - a new pair.
   * @returns the keys the api has from now on.
   */
  async addKeys(keys: PushKeys): Promise<PushKeys> {
    const { id, publicKey, privateKey } = pushKeys;
    const [saved] = await deps()
      .database.insert(pushKeys)
      .values(keys)
      // An update that changes nothing: with `do nothing` a row that is there already would not come back.
      .onConflictDoUpdate({ target: id, set: { id: sql`excluded.id` } })
      .returning({ publicKey, privateKey });
    return { ...keys, ...saved };
  }
}

/** The instance the services use. */
export const pushRepository = new PushRepository();
