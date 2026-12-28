import { CONSTANTS } from '@constants';
import type { FieldProblem } from '@models';
import { lengthProblems } from './field-problems.helper.ts';

/**
 * Checks where Home Assistant is to hear of the timers. The api writes there from inside the server's network, so it has
 * to be the address of a webhook, and nothing else: it takes what the api says, and does nothing the address asks for.
 *
 * @param webhook - the address a person gave.
 * @returns every problem with it; empty when there is none.
 */
export function homeWebhookProblems(webhook: string): FieldProblem[] {
  const { WEBHOOK_EXAMPLE, WEBHOOK_MAX_LENGTH } = CONSTANTS.HOME;
  if (isWebhook(webhook)) return lengthProblems('webhook', webhook, WEBHOOK_MAX_LENGTH);
  return [
    { field: 'webhook', problem: `is not the address of a webhook of Home Assistant, such as ${WEBHOOK_EXAMPLE}` },
  ];
}

/**
 * @param address - an address.
 * @returns whether it is a webhook's, with nothing before the host and nothing after the path.
 */
function isWebhook(address: string): boolean {
  if (!URL.canParse(address)) return false;
  const { protocol, username, password, pathname, search, hash } = new URL(address);
  return (
    /^https?:$/.test(protocol) &&
    CONSTANTS.HOME.WEBHOOK_PATH.test(pathname) &&
    [username, password, search, hash].every(part => part === '')
  );
}
