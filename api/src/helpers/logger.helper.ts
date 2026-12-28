import { type Logger, createLogger, transports } from 'winston';
import { LOG_FORMATS } from './log-formats.helper.ts';

/**
 * The api's only logger: it writes to stdout, JSON by default. Never log a secret or a person's data; when an error's
 * text may contain a credential (a connection string, say), log a label instead of the error.
 */
export const logger: Logger = createLogger({
  level: 'info',
  format: LOG_FORMATS.json,
  transports: [new transports.Console()],
});
