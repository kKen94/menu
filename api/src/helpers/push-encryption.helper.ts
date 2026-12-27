import { createCipheriv, createECDH, hkdfSync, randomBytes } from 'node:crypto';
import { CONSTANTS } from '@constants';
import type { PushDevice } from '@models';

/**
 * Encrypts a message for one device (RFC 8291): its browser alone can read it, not the push service in between.
 *
 * The primitives are Node's; what is written here is how the RFC puts them together, and its own example is in the spec.
 *
 * @param message - the message: up to 3,993 bytes, one record of the coding.
 * @param device - the keys of the device.
 * @param sender - the pair of keys of this message, already made, and its salt: only the RFC's example gives them.
 * @returns the body of the request to the push service, in the `aes128gcm` coding (RFC 8188).
 */
export function encryptPush(
  message: string,
  { p256dh, auth }: Pick<PushDevice, 'p256dh' | 'auth'>,
  { pair = newPair(), salt = randomBytes(CONSTANTS.PUSH.ENCRYPTION.SALT) } = {},
): Buffer {
  const { CODING, SECRET, KEY, NONCE, RECORD, LAST_RECORD } = CONSTANTS.PUSH.ENCRYPTION;
  const deviceKey = Buffer.from(p256dh, 'base64url');
  const senderKey = pair.getPublicKey();

  const info = Buffer.concat([Buffer.from('WebPush: info\0'), deviceKey, senderKey]);
  const shared = pair.computeSecret(deviceKey);
  const secret = Buffer.from(hkdfSync('sha256', shared, Buffer.from(auth, 'base64url'), info, SECRET));
  const key = Buffer.from(hkdfSync('sha256', secret, salt, `Content-Encoding: ${CODING}\0`, KEY));
  const nonce = Buffer.from(hkdfSync('sha256', secret, salt, 'Content-Encoding: nonce\0', NONCE));

  const recordSize = Buffer.alloc(4);
  recordSize.writeUInt32BE(RECORD);
  const cipher = createCipheriv('aes-128-gcm', key, nonce);
  return Buffer.concat([
    salt,
    recordSize,
    Buffer.from([senderKey.length]),
    senderKey,
    cipher.update(message, 'utf8'),
    cipher.update(Buffer.from([LAST_RECORD])),
    cipher.final(),
    cipher.getAuthTag(),
  ]);
}

/**
 * @returns a new pair of keys: every message has its own.
 */
function newPair(): ReturnType<typeof createECDH> {
  const pair = createECDH(CONSTANTS.PUSH.CURVE.NODE);
  pair.generateKeys();
  return pair;
}
