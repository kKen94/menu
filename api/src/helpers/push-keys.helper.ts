import { createPrivateKey, generateKeyPairSync, sign } from 'node:crypto';
import { CONSTANTS } from '@constants';
import type { PushKeys } from '@models';

/**
 * Makes the keys the api signs its notifications with.
 *
 * @returns a new pair.
 */
export function newPushKeys(): PushKeys {
  const { x, y, d } = generateKeyPairSync('ec', { namedCurve: CONSTANTS.PUSH.CURVE.JWK }).privateKey.export({
    format: 'jwk',
  });
  // Not compressed, a point is the byte 4 and its two coordinates.
  const point = [Buffer.from([4]), Buffer.from(String(x), 'base64url'), Buffer.from(String(y), 'base64url')];
  return { publicKey: Buffer.concat(point).toString('base64url'), privateKey: String(d) };
}

/**
 * Says who sends a message, to the push service that takes it (VAPID, RFC 8292): a token signed with the api's keys, for
 * that service alone and for a few hours.
 *
 * @param endpoint - the address of the device.
 * @param contact - whom the push service can write to about the messages: the app's own address, which it knows already.
 * @param keys - the api's keys.
 * @returns the `Authorization` header.
 */
export function pushAuthorizationOf(endpoint: string, contact: string, { publicKey, privateKey }: PushKeys): string {
  const { CURVE, COORDINATE_BYTES, TOKEN_HOURS } = CONSTANTS.PUSH;
  const claims = {
    aud: new URL(endpoint).origin,
    exp: Math.floor(Date.now() / 1000) + TOKEN_HOURS * 3600,
    sub: contact,
  };
  const token = [{ typ: 'JWT', alg: 'ES256' }, claims]
    .map(part => Buffer.from(JSON.stringify(part)).toString('base64url'))
    .join('.');
  const point = Buffer.from(publicKey, 'base64url').subarray(1);
  const key = createPrivateKey({
    format: 'jwk',
    key: {
      kty: 'EC',
      crv: CURVE.JWK,
      x: point.subarray(0, COORDINATE_BYTES).toString('base64url'),
      y: point.subarray(COORDINATE_BYTES).toString('base64url'),
      d: privateKey,
    },
  });
  const signature = sign('sha256', Buffer.from(token), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url');
  return `vapid t=${token}.${signature}, k=${publicKey}`;
}
