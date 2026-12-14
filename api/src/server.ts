import 'reflect-metadata';
import { createApp } from '@app';
import { loadEnvironment } from '@configs';
import { CONSTANTS } from '@constants';
import { initDeps } from '@deps';
import { configureLogger, logger } from '@helpers';

/**
 * Starts the api: checks the environment, binds the dependencies and listens. On SIGTERM (what `docker stop` sends) or
 * SIGINT (Ctrl-C) it stops taking requests and exits once the open ones are done, or after a timeout.
 */
function start(): void {
  const environment = loadEnvironment();
  configureLogger({ level: environment.logLevel, pretty: environment.nodeEnv === 'development' });
  initDeps({ environment });

  const server = createApp().listen(environment.port, () => {
    logger.info(`api ${environment.appVersion} listening on port ${environment.port}`);
  });
  server.on('error', (error: Error) => {
    logger.error('The HTTP server failed', { stack: error.stack });
    process.exit(1);
  });

  const stop = (signal: NodeJS.Signals): void => {
    logger.info(`${signal} received: closing`);
    setTimeout(() => process.exit(1), CONSTANTS.SHUTDOWN_TIMEOUT_MS).unref();
    server.close(error => process.exit(error ? 1 : 0));
  };
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
}

try {
  start();
} catch (error: unknown) {
  logger.error('The api did not start', { stack: error instanceof Error ? error.stack : String(error) });
  process.exitCode = 1;
}
