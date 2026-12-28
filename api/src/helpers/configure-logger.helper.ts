import { transports } from 'winston';
import { LOG_FORMATS } from './log-formats.helper.ts';
import { logger } from './logger.helper.ts';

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
