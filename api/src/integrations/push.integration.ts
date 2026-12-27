import { CONSTANTS } from '@constants';
import { encryptPush, pushAuthorizationOf } from '@helpers';
import type { PushDevice, PushKeys } from '@models';

/**
 * Hands messages to the push services of the browsers, which take them to the devices (RFC 8030).
 *
 * Golden example of an integration: one request to somebody else's server, with a limit on how long it can take, and
 * its answer in the api's own words. Whether to try again is up to the service.
 */
export class PushIntegration {
  /**
   * Sends a message to a device.
   *
   * @param device - the device, whose address the service has checked.
   * @param message - the message, in JSON.
   * @param keys - the api's keys.
   * @returns whether the device still wants the api's messages: `false` when its push service says it is gone.
   * @throws Error when the push service cannot be reached, or does not take the message: it says why.
   */
  async send(device: PushDevice, message: string, keys: PushKeys): Promise<boolean> {
    const { ENCRYPTION, TTL_SECONDS, TIMEOUT_MS } = CONSTANTS.PUSH;
    const response = await fetch(device.endpoint, {
      method: 'POST',
      headers: {
        Authorization: pushAuthorizationOf(device.endpoint, device.origin, keys),
        'Content-Encoding': ENCRYPTION.CODING,
        'Content-Type': 'application/octet-stream',
        TTL: String(TTL_SECONDS),
        Urgency: 'high',
      },
      body: encryptPush(message, device),
      redirect: 'error',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const answer = await response.text();
    if (response.ok) return true;
    if (response.status === 404 || response.status === 410) return false;
    throw new Error(`${new URL(device.endpoint).host} answered ${response.status}: ${answer}`);
  }
}

/** The instance the services use. */
export const pushIntegration = new PushIntegration();
