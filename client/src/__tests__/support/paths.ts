import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

// Where the tests find the files they read.

export const CLIENT_DIR = resolve(import.meta.dirname, '../../..');

/** ngsw-config.json, which says what the service worker keeps on the phone and which pages it opens from there. */
export const WORKER_CONFIG_FILE = join(CLIENT_DIR, 'ngsw-config.json');

/** public/service-worker.js, which the app registers, and the worker of Angular it starts. */
export const OUR_WORKER_FILE = join(CLIENT_DIR, 'public/service-worker.js');
export const ANGULAR_WORKER_FILE = createRequire(import.meta.url).resolve('@angular/service-worker/ngsw-worker.js');
