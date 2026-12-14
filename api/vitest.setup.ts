import 'reflect-metadata';
import { loadEnvironment } from '@configs';
import { createDatabase } from '@db';
import { initDeps } from '@deps';
import { logger } from '@helpers';

// The variables the api reads, with test values. The modules have no defaults of their own (configs/), so every
// variable is set here, as api/.env.local sets them on a developer's machine and the compose file in production.
process.env['NODE_ENV'] ??= 'test';
process.env['PORT'] ??= '3000';
process.env['LOG_LEVEL'] ??= 'info';
process.env['APP_VERSION'] ??= 'test';
// Set, not defaulted: the dev database's address, if the shell has it, must never reach a spec. Nothing listens on
// port 1 of this machine, so a unit spec that queries by mistake fails at once; the database specs bind a database
// of their own (__tests__/support/test-database.ts).
process.env['MENU_DATABASE_URL'] = 'postgres://unit-tests@127.0.0.1:1/unit_tests_have_no_database';

const environment = loadEnvironment();
initDeps({ environment, database: createDatabase({ url: environment.databaseUrl, onIdleError: () => undefined }) });

// The specs check behaviour, not log output: one that needs a log line spies on the logger, which sees the call even
// while the logger is silent.
logger.silent = true;
