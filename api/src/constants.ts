/**
 * The api's fixed values: the same in every environment, so they are not configuration (that is in configs/), and read
 * by more than one file, so they are never a literal repeated across files.
 */
export const CONSTANTS = {
  /** Every HTTP route starts here; `/mcp` and the client's pages are outside it. */
  API_PREFIX: '/api',
  /** The header that carries a request's id: read from the caller when it is well formed, always sent back. */
  REQUEST_ID_HEADER: 'X-Request-Id',
  /** A caller's request id is kept only when it looks like one: 8 to 64 letters, digits and dashes. */
  REQUEST_ID_PATTERN: /^[A-Za-z0-9-]{8,64}$/,
  /** How long a shutdown waits for the open requests: less than the 10 seconds Docker waits before killing. */
  SHUTDOWN_TIMEOUT_MS: 8_000,
} as const;
