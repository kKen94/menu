import 'reflect-metadata';
import { createApp } from '@app';
import { loadEnvironment } from '@configs';
import { CONSTANTS } from '@constants';
import { closeDatabase, createDatabase, migrateDatabase } from '@db';
import { initDeps } from '@deps';
import { causesOf, configureLogger, loadClientFiles, logger } from '@helpers';
import { alarmService } from '@services';

/**
 * Starts the api: checks the environment, reads the client's build when there is one, opens the database and applies the
 * migrations it does not have, binds the dependencies, takes up the alarms still to ring and listens. A failing migration
 * stops the start before the api serves anything (ADR 0005), and so does a client folder without index.html.
 *
 * On SIGTERM (what `docker stop` sends) or SIGINT (Ctrl-C) it stops taking requests and, once the open ones are done and
 * the alarms that are ringing have rung, closes the database and exits; after a timeout it exits anyway.
 */
async function start(): Promise<void> {
  const environment = loadEnvironment();
  configureLogger({ level: environment.logLevel, pretty: environment.nodeEnv === 'development' });
  const clientFiles = environment.clientDir === undefined ? undefined : await loadClientFiles(environment.clientDir);
  const database = createDatabase({
    url: environment.databaseUrl,
    onIdleError: error => {
      logger.warn('An idle database connection broke: the next query opens a new one', { stack: error.stack });
    },
  });
  try {
    await migrateDatabase(database);
  } catch (error: unknown) {
    await closeDatabase(database);
    throw error;
  }
  initDeps({ environment, database });
  await alarmService.start();

  const mcp =
    environment.mcpToken === undefined ? undefined : { token: environment.mcpToken, version: environment.appVersion };
  const server = createApp({ clientFiles, mcp, release: environment.appVersion }).listen(environment.port, () => {
    logger.info(`api ${environment.appVersion} listening on port ${environment.port}`);
    logger.info(
      clientFiles === undefined
        ? 'Not serving the client: MENU_CLIENT_DIR is not set'
        : `Serving the client's ${clientFiles.size} files from ${environment.clientDir}`,
    );
    logger.info(
      mcp === undefined
        ? 'Not serving the MCP server: MENU_MCP_TOKEN_FILE is not set'
        : `Serving the MCP server on ${CONSTANTS.MCP.PATH}`,
    );
  });
  server.on('error', (error: Error) => {
    logger.error('The HTTP server failed', { stack: error.stack });
    process.exit(1);
  });

  const stop = (signal: NodeJS.Signals): void => {
    logger.info(`${signal} received: closing`);
    setTimeout(() => process.exit(1), CONSTANTS.SHUTDOWN_TIMEOUT_MS).unref();
    server.close(serverError => {
      Promise.allSettled([alarmService.stop()])
        .then(async () => closeDatabase(database))
        .then(
          () => process.exit(serverError ? 1 : 0),
          () => process.exit(1),
        );
    });
  };
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
}

start().catch((error: unknown) => {
  logger.error('The api did not start', {
    stack: error instanceof Error ? error.stack : String(error),
    ...causesOf(error),
  });
  process.exitCode = 1;
});
