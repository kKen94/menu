import { inspect } from 'node:util';
import { CONSTANTS } from '@constants';

/**
 * @param value - an error, or anything else thrown or set as a cause.
 * @returns its stack, or its message when it has none, or the value as text.
 */
function asText(value: unknown): string {
  if (value instanceof Error) return value.stack ?? value.message;
  return typeof value === 'string' ? value : inspect(value);
}

/**
 * The errors behind the one thrown, for the log: a service wraps the database's error in a 503, and Drizzle wraps the
 * driver's error, which says what really happened (a refused connection, a timeout). The error middleware and the
 * startup in server.ts log them, following causes of causes up to `CONSTANTS.CAUSE_DEPTH`.
 *
 * @param error - what was thrown.
 * @returns `{ cause }` with each cause's stack, the closest first, or nothing when there is no cause.
 */
export function causesOf(error: unknown): { cause?: string } {
  const causes: string[] = [];
  let current: unknown = error instanceof Error ? error.cause : undefined;
  while (current !== undefined && causes.length < CONSTANTS.CAUSE_DEPTH) {
    causes.push(asText(current));
    current = current instanceof Error ? current.cause : undefined;
  }
  return causes.length > 0 ? { cause: causes.join('\nCaused by: ') } : {};
}
