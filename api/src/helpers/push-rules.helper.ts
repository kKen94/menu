import { CONSTANTS } from '@constants';
import type { FieldProblem, PushDevice } from '@models';

/**
 * Checks a device that wants the notifications. The api will write to the address it gives, from inside the server's
 * network: so that address has to be a browser's push service.
 *
 * @param device - what its browser gave.
 * @returns every field that breaks a rule; empty when there is none.
 */
export function pushDeviceProblems({ endpoint, p256dh, auth, origin }: PushDevice): FieldProblem[] {
  const { KEY_BYTES } = CONSTANTS.PUSH;
  return [
    ...(isPushService(endpoint) ? [] : [{ field: 'endpoint', problem: 'is not the address of a push service' }]),
    ...keyProblems('p256dh', p256dh, KEY_BYTES.P256DH),
    ...keyProblems('auth', auth, KEY_BYTES.AUTH),
    ...(isOrigin(origin) ? [] : [{ field: 'origin', problem: 'is not the origin of a site, such as https://a.site' }]),
  ];
}

/**
 * @param endpoint - the address a device gave.
 * @returns whether it is on a push service of a browser, or on a host under one.
 */
function isPushService(endpoint: string): boolean {
  if (!URL.canParse(endpoint)) return false;
  const { protocol, hostname, port } = new URL(endpoint);
  return (
    protocol === 'https:' &&
    port === '' &&
    CONSTANTS.PUSH.SERVICES.some(service => hostname === service || hostname.endsWith(`.${service}`))
  );
}

/**
 * @param origin - where a device says the app is.
 * @returns whether it is the origin of a web page, and nothing more.
 */
function isOrigin(origin: string): boolean {
  return /^https?:/.test(origin) && URL.canParse(origin) && new URL(origin).origin === origin;
}

/**
 * @param field - which key it is.
 * @param key - the key, in base64url.
 * @param bytes - how long it has to be.
 * @returns the problem, in a list to spread; empty when there is none.
 */
function keyProblems(field: string, key: string, bytes: number): FieldProblem[] {
  const found = /^[\w-]*$/.test(key) ? Buffer.from(key, 'base64url').length : 0;
  return found === bytes ? [] : [{ field, problem: `is not a key of ${bytes} bytes in base64url` }];
}
