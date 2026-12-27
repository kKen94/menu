import { createPublicKey, verify } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { newPushKeys, pushAuthorizationOf } from '@helpers';

/**
 * Reads the header as a push service does, which checks the signature with the key the header itself carries.
 *
 * @param header - the `Authorization` header.
 * @returns what the token says, whose key it is, and whether the signature is that key's.
 */
function readAuthorization(header: string): { head: unknown; claims: unknown; key: string; isSigned: boolean } {
  const [, token = '', key = ''] = /^vapid t=([\w.-]+), k=([\w-]+)$/.exec(header) ?? [];
  const [head = '', claims = '', signature = ''] = token.split('.');
  const point = Buffer.from(key, 'base64url');
  const publicKey = createPublicKey({
    format: 'jwk',
    key: {
      kty: 'EC',
      crv: 'P-256',
      x: point.subarray(1, 33).toString('base64url'),
      y: point.subarray(33).toString('base64url'),
    },
  });
  return {
    head: JSON.parse(Buffer.from(head, 'base64url').toString()),
    claims: JSON.parse(Buffer.from(claims, 'base64url').toString()),
    key,
    isSigned: verify(
      'sha256',
      Buffer.from(`${head}.${claims}`),
      { key: publicKey, dsaEncoding: 'ieee-p1363' },
      Buffer.from(signature, 'base64url'),
    ),
  };
}

describe('Given the keys the api signs its notifications with', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-27T12:00:00Z') });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('When they are made', () => {
    it('Then they are a point of the curve, not compressed, and its secret, and never the same twice', () => {
      expect.assertions(4);

      const { publicKey, privateKey } = newPushKeys();

      expect(Buffer.from(publicKey, 'base64url')).toHaveLength(65);
      expect(Buffer.from(publicKey, 'base64url')[0]).toBe(4);
      expect(Buffer.from(privateKey, 'base64url')).toHaveLength(32);
      expect(newPushKeys().publicKey).not.toBe(publicKey);
    });
  });

  describe('When they sign a message', () => {
    it('Then the push service reads who sends it, for that service alone and for twelve hours (RFC 8292)', () => {
      expect.assertions(1);
      const keys = newPushKeys();

      const header = pushAuthorizationOf('https://web.push.apple.com/a-device', 'https://menu.test', keys);

      expect(readAuthorization(header)).toEqual({
        head: { typ: 'JWT', alg: 'ES256' },
        claims: {
          aud: 'https://web.push.apple.com',
          exp: Date.parse('2026-12-28T00:00:00Z') / 1000,
          sub: 'https://menu.test',
        },
        key: keys.publicKey,
        isSigned: true,
      });
    });

    it('Then the signature is good whatever the keys are, those with leading zeros included', () => {
      expect.assertions(1);

      const areSigned = Array.from({ length: 300 }, () => {
        const header = pushAuthorizationOf('https://web.push.apple.com/a-device', 'https://menu.test', newPushKeys());
        return readAuthorization(header).isSigned;
      });

      expect(areSigned.every(Boolean)).toBe(true);
    });
  });
});
