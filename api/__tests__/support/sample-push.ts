import { createDecipheriv, createECDH, hkdfSync, randomBytes } from 'node:crypto';
import type { PushDevice } from '@models';

/** A device as the api knows it, with what only its browser has: the way to read a message. */
export interface SampleBrowser {
  device: PushDevice;
  /** Reads the body of a request to the push service, as the browser does (RFC 8291). */
  read: (body: Buffer) => string;
}

/**
 * Makes a browser that wants the notifications.
 *
 * @param changes - the fields of its device that matter to the spec.
 * @returns the browser, with keys of its own.
 */
export function sampleBrowser(changes: Partial<PushDevice> = {}): SampleBrowser {
  const pair = createECDH('prime256v1');
  const publicKey = pair.generateKeys();
  const auth = randomBytes(16);
  const device = {
    endpoint: `https://web.push.apple.com/${randomBytes(8).toString('hex')}`,
    p256dh: publicKey.toString('base64url'),
    auth: auth.toString('base64url'),
    origin: 'https://menu.test',
    ...changes,
  };
  const read = (body: Buffer): string => {
    const salt = body.subarray(0, 16);
    const senderKey = body.subarray(21, 21 + (body[20] ?? 0));
    const record = body.subarray(21 + senderKey.length);
    const info = Buffer.concat([Buffer.from('WebPush: info\0'), publicKey, senderKey]);
    const secret = Buffer.from(hkdfSync('sha256', pair.computeSecret(senderKey), auth, info, 32));
    const derive = (what: string, length: number): Buffer =>
      Buffer.from(hkdfSync('sha256', secret, salt, `Content-Encoding: ${what}\0`, length));
    const decipher = createDecipheriv('aes-128-gcm', derive('aes128gcm', 16), derive('nonce', 12));
    decipher.setAuthTag(record.subarray(-16));
    const plain = Buffer.concat([decipher.update(record.subarray(0, -16)), decipher.final()]);
    return plain.subarray(0, plain.lastIndexOf(2)).toString('utf8');
  };
  return { device, read };
}
