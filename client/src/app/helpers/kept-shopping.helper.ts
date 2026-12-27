import { CONSTANTS } from '@constants';
import type { KeptShopping, ShoppingItem, ShoppingStatus } from '@models';

/**
 * Reads the shopping list from what the browser kept, which an older release or another hand may have written.
 *
 * @param saved - the text the browser kept; null when there is none.
 * @returns the list, when all its lines are written as the app writes them: a list with a line less would not say so. And
 *   the statuses still to send, without the ones that are not.
 */
export function keptShoppingOf(saved: string | null): KeptShopping {
  try {
    const parsed: unknown = JSON.parse(saved ?? '{}');
    if (typeof parsed !== 'object' || parsed === null) return { unsent: {} };
    const { items, unsent } = parsed as Record<string, unknown>;
    return {
      ...(Array.isArray(items) && items.every(item => isItem(item)) && { items }),
      unsent: Object.fromEntries(
        Object.entries(typeof unsent === 'object' && unsent !== null ? unsent : {}).filter(
          (entry): entry is [string, ShoppingStatus] => /^\d+$/.test(entry[0]) && isStatus(entry[1]),
        ),
      ),
    };
  } catch {
    return { unsent: {} };
  }
}

/**
 * Puts the statuses the person chose on the lines, where the api does not know them yet.
 *
 * @param kept - what the phone keeps of the list.
 * @returns the lines, as the person left them; nothing until the list is known.
 */
export function shoppingItemsOf({ items, unsent }: KeptShopping): readonly ShoppingItem[] | undefined {
  return items?.map(item => ({ ...item, status: unsent[item.id] ?? item.status }));
}

/**
 * Forgets the statuses the api has been told.
 *
 * @param unsent - the statuses still to send.
 * @param sent - the ones that arrived.
 * @returns the ones left: the ones the person chose, or changed, while the others were on their way.
 */
export function unsentAfter(unsent: KeptShopping['unsent'], sent: KeptShopping['unsent']): KeptShopping['unsent'] {
  return Object.fromEntries(Object.entries(unsent).filter(([id, status]) => sent[id] !== status));
}

/**
 * @param value - what the browser kept of a line.
 * @returns whether it has what the page cannot do without, each of its own type.
 */
function isItem(value: unknown): value is ShoppingItem {
  if (typeof value !== 'object' || value === null) return false;
  const { id, name, status, unit = 'piece' } = value as Record<string, unknown>;
  const units = Object.keys({ ...CONSTANTS.MEASURES, ...CONSTANTS.UNIT_WORDS });
  return Number.isInteger(id) && typeof name === 'string' && isStatus(status) && units.includes(String(unit));
}

/**
 * @param value - what the browser kept of a status.
 * @returns whether it is one.
 */
function isStatus(value: unknown): value is ShoppingStatus {
  return Object.keys(CONSTANTS.SHOPPING_STATUSES).some(status => status === value);
}
