import { PushKeyDto } from 'dto';

/**
 * Turns the api's public key into the dto a browser asks for the notifications with.
 *
 * @param publicKey - the key, in base64url.
 * @returns the dto `GET /api/push/key` answers with.
 */
export function toPushKeyDto(publicKey: string): PushKeyDto {
  return Object.assign(new PushKeyDto(), { publicKey } satisfies PushKeyDto);
}
