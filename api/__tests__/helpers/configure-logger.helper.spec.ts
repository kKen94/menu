import { afterEach, describe, expect, it } from 'vitest';
import { LOG_FORMATS, configureLogger, logger } from '@helpers';

describe('Given configureLogger', () => {
  afterEach(() => {
    // Back to what vitest.setup.ts left: configure() also turns the logger's `silent` off.
    configureLogger({ level: 'info', pretty: false });
    logger.silent = true;
  });

  it.each([
    ['debug', true, 'pretty'],
    ['warn', false, 'json'],
  ] as const)('Then level %s with pretty=%s gives that level and the %s format', (level, pretty, format) => {
    expect.assertions(2);

    configureLogger({ level, pretty });

    expect(logger.level).toBe(level);
    expect(logger.format).toBe(LOG_FORMATS[format]);
  });
});
