import 'reflect-metadata';
import { loadEnvironment } from '@configs';
import { initDeps } from '@deps';
import { logger } from '@helpers';

// The variables the api reads, with test values. The modules have no defaults of their own (configs/), so every
// variable is set here, as api/.env.local sets them on a developer's machine and the compose file in production.
process.env['NODE_ENV'] ??= 'test';
process.env['PORT'] ??= '3000';
process.env['LOG_LEVEL'] ??= 'info';
process.env['APP_VERSION'] ??= 'test';

initDeps({ environment: loadEnvironment() });

// The specs check behaviour, not log output: one that needs a log line spies on the logger, which sees the call even
// while the logger is silent.
logger.silent = true;
