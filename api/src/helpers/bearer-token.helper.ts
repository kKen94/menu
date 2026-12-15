import { createHash, timingSafeEqual } from 'node:crypto';
import { CONSTANTS } from '@constants';

/**
 * Whether an `Authorization` header carries the expected bearer token (ADR 0007). The two tokens are compared through
 * their SHA-256 digests, which always have the same length, with `timingSafeEqual`: how long the comparison takes says
 * nothing about how much of the token matched, nor about its length.
 *
 * @param authorization - the request's `Authorization` header, if it has one.
 * @param expected - the token the api was configured with.
 * @returns `true` only for `Bearer <the expected token>`, whatever the case of `Bearer`.
 */
export function carriesBearerToken(authorization: string | undefined, expected: string): boolean {
  const token = CONSTANTS.MCP.TOKEN.HEADER.exec(authorization ?? '')?.[1];
  if (token === undefined) return false;
  return timingSafeEqual(digestOf(token), digestOf(expected));
}

/**
 * @param token - a token.
 * @returns its SHA-256 digest: 32 bytes, whatever the token's length.
 */
function digestOf(token: string): Buffer {
  return createHash('sha256').update(token).digest();
}
