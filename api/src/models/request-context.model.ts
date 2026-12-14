/** What the api knows about the request it is serving, available anywhere down the call (helpers/request-context). */
export interface RequestContext {
  /** The request's id: the caller's `X-Request-Id` when it is well formed, otherwise a new UUID. */
  requestId: string;
}
