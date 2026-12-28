import type { Logform } from 'winston';
import { currentRequestId } from './request-context.helper.ts';

/**
 * Stamps the id of the request being served on a line logged while serving it, unless the line has one.
 *
 * Golden example of a helper: functions alone, which the other layers share, importing nothing from them but models. A
 * fixed value they need is in constants.ts, and what is made once, such as the formats of the log
 * (log-formats.helper.ts), in a file of its own.
 *
 * @param line - what is logged.
 * @returns the same line, with the id.
 */
export function withRequestId(line: Logform.TransformableInfo): Logform.TransformableInfo {
  const id = currentRequestId();
  if (id !== undefined && line['requestId'] === undefined) line['requestId'] = id;
  return line;
}

/**
 * Writes a line for a person to read: the time, the level, the message, then the other fields and the stack.
 *
 * @param line - what is logged.
 * @returns the text.
 */
export function readableLineOf({ level, message, timestamp, stack, ...fields }: Logform.TransformableInfo): string {
  const details = Object.keys(fields).length > 0 ? ` ${JSON.stringify(fields)}` : '';
  const trace = typeof stack === 'string' ? `\n${stack}` : '';
  return `${String(timestamp)} ${level} ${String(message)}${details}${trace}`;
}
