import { format } from 'winston';
import { readableLineOf, withRequestId } from './log-line.helper.ts';

/**
 * The formats the logger can write. `errors({ stack: true })` comes first in both: winston writes only an object's
 * enumerable fields, and an Error's message and stack are not, so without it a logged error is an empty object.
 */
export const LOG_FORMATS = {
  /** One JSON object per line, with an ISO-8601 timestamp in UTC: what the container's log collector reads. */
  json: format.combine(format.errors({ stack: true }), format(withRequestId)(), format.timestamp(), format.json()),
  /** One readable, coloured line per event, for a developer's terminal. */
  pretty: format.combine(
    format.errors({ stack: true }),
    format(withRequestId)(),
    format.timestamp(),
    format.colorize(),
    format.printf(readableLineOf),
  ),
} as const;
