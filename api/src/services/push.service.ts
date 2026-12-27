import { CONSTANTS } from '@constants';
import { causesOf, logger, newPushKeys, pushDeviceProblems, pushMessageOf, refuseProblems } from '@helpers';
import { pushIntegration } from '@integrations';
import type { PushDevice, PushKeys, PushNotification } from '@models';
import { pushRepository } from '@repositories';

/** The notifications on the phones and the computers that want them (C3, ADR 0022). */
export class PushService {
  /**
   * @returns the key a browser needs to ask for the notifications.
   */
  async publicKey(): Promise<string> {
    return (await this.#keys()).publicKey;
  }

  /**
   * Remembers a device that wants the notifications. It can say so again at any time: it is there once.
   *
   * @param device - what its browser gave.
   * @throws BadRequestError when something in it is wrong.
   */
  async addDevice(device: PushDevice): Promise<void> {
    refuseProblems(pushDeviceProblems(device));
    await pushRepository.putDevice(device);
  }

  /**
   * Shows a notification on every device. A device that does not want them any more is forgotten; when a message does
   * not get through it is tried again a few times, and then the log says why.
   *
   * @param notification - what it says.
   */
  async notify(notification: PushNotification): Promise<void> {
    const [devices, keys] = await Promise.all([pushRepository.devices(), this.#keys()]);
    const reached = await Promise.all(devices.map(async device => this.#deliver(device, notification, keys)));
    logger.info(`A notification reached ${reached.filter(Boolean).length} devices of ${devices.length}`);
  }

  /**
   * @param device - the device.
   * @param notification - what to show on it.
   * @param keys - the api's keys.
   * @returns whether its push service took the message.
   */
  async #deliver(device: PushDevice, notification: PushNotification, keys: PushKeys): Promise<boolean> {
    const message = pushMessageOf(notification, device.origin);
    let failure: unknown;
    for (const wait of [0, ...CONSTANTS.PUSH.RETRY_WAITS_MS]) {
      await new Promise(resolve => setTimeout(resolve, wait));
      try {
        if (await pushIntegration.send(device, message, keys)) return true;
        await pushRepository.removeDevice(device.endpoint);
        return false;
      } catch (error: unknown) {
        failure = error;
      }
    }
    logger.warn('A notification did not reach a device', { reason: String(failure), ...causesOf(failure) });
    return false;
  }

  /**
   * @returns the api's keys: the first time they are needed, it makes them.
   */
  async #keys(): Promise<PushKeys> {
    return (await pushRepository.keys()) ?? pushRepository.addKeys(newPushKeys());
  }
}

/** The instance the controllers and the alarms use. */
export const pushService = new PushService();
