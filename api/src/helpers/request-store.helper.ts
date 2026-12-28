import { AsyncLocalStorage } from 'node:async_hooks';
import type { RequestContext } from '@models';

/** The context of the request being served, kept by Node across every await of that request. */
export const requestStore = new AsyncLocalStorage<RequestContext>();
