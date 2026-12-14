import { type Logger, createLogger, format, transports } from 'winston';
import { currentRequestId } from './request-context.helper.ts';

/** Stamps the id of the request being served on every line logged while serving it, unless the line has one. */
const requestId = format(info => {
  const id = currentRequestId();
  if (id !== undefined && info['requestId'] === undefined) info['requestId'] = id;
  return info;
});

/**
 * The formats the logger can write. `errors({ stack: true })` comes first in both: winston writes only an object's
 * enumerable fields, and an Error's message and stack are not, so without it a logged error is an empty object.
 */
export const LOG_FORMATS = {
  /** One JSON object per line, with an ISO-8601 timestamp in UTC: what the container's log collector reads. */
  json: format.combine(format.errors({ stack: true }), requestId(), format.timestamp(), format.json()),
  /** One readable, coloured line per event, for a developer's terminal. */
  pretty: format.combine(
    format.errors({ stack: true }),
    requestId(),
    format.timestamp(),
    format.colorize(),
    format.printf(({ level, message, timestamp, stack, ...fields }) => {
      const details = Object.keys(fields).length > 0 ? ` ${JSON.stringify(fields)}` : '';
      const trace = typeof stack === 'string' ? `\n${stack}` : '';
      return `${String(timestamp)} ${level} ${String(message)}${details}${trace}`;
    }),
  ),
} as const;

/**
 * The api's only logger: it writes to stdout, JSON by default. Never log a secret or a person's data; when an error's
 * text may contain a credential (a connection string, say), log a label instead of the error.
 *
 * Golden example of a helper: a small piece the other layers share, importing nothing from them but models.
 */
export const logger: Logger = createLogger({
  level: 'info',
  format: LOG_FORMATS.json,
  transports: [new transports.Console()],
});

/**
 * Sets the level and the format from the checked environment: server.ts calls it once, at startup.
 *
 * @param options - `level`, the least severe level to write; `pretty`, readable lines instead of JSON.
 */
export function configureLogger(options: { level: string; pretty: boolean }): void {
  logger.configure({
    level: options.level,
    format: options.pretty ? LOG_FORMATS.pretty : LOG_FORMATS.json,
    transports: [new transports.Console()],
  });
}
