import { CONSTANTS } from '@constants';
import type { ShoppingGroup, ShoppingItem, ShoppingRow } from '@models';
import { ingredientLineOf } from './amounts.helper';

/**
 * Lays out what to buy as the page of the shopping list shows it: by place, in one row for each thing, whose button is
 * pressed once it is taken.
 *
 * @param items - the lines of the list.
 * @returns the places where there is something to buy, or taken already, in the order of the page.
 */
export function shoppingGroupsOf(items: readonly ShoppingItem[]): readonly ShoppingGroup[] {
  const listed = items.filter(({ status }) => status !== 'to_check');
  const isPlace = (aisle: string): boolean => aisle in CONSTANTS.SHOPPING_PLACES;
  const known = new Map(listed.filter(({ aisle }) => isPlace(aisle)).map(({ name, aisle }) => [plainOf(name), aisle]));
  // What is usually at home and is not there goes with the same thing for another recipe, or on the shelves. So does what
  // comes from a place this release does not know: left out, nobody would buy it.
  const placeOf = ({ name, aisle }: ShoppingItem): string =>
    isPlace(aisle) ? aisle : (known.get(plainOf(name)) ?? 'shelf');
  return Object.entries(CONSTANTS.SHOPPING_PLACES)
    .map(([place, label]) => ({
      label,
      rows: rowsOf(
        listed.filter(item => placeOf(item) === place),
        ({ status }) => status === 'taken',
      ),
    }))
    .filter(({ rows }) => rows.length > 0);
}

/**
 * Lays out what is usually at home, to be checked before going to the shop: in one row for each thing, whose button is
 * pressed when it is missing, and then it is among the things to buy too.
 *
 * @param items - the lines of the list.
 * @returns the rows.
 */
export function shoppingAtHomeOf(items: readonly ShoppingItem[]): readonly ShoppingRow[] {
  return rowsOf(
    items.filter(({ aisle }) => aisle === 'at_home'),
    ({ status }) => status !== 'to_check',
  );
}

/**
 * Says how far the shopping is, in words.
 *
 * @param rows - every row to buy, or taken.
 * @returns how many are left, or how many are taken.
 */
export function shoppingProgressOf(rows: readonly ShoppingRow[]): string {
  const taken = rows.filter(({ pressed }) => pressed).length;
  if (rows.length === 0) return 'Niente da comprare';
  if (taken === rows.length) return 'Hai preso tutto';
  if (taken > 0) return `${taken} ${taken === 1 ? 'presa' : 'prese'} su ${rows.length}`;
  return rows.length === 1 ? 'Una cosa da prendere' : `${rows.length} cose da prendere`;
}

/**
 * Puts the lines of the same thing in one row, whatever the capitals and the accents of its name.
 *
 * @param items - the lines.
 * @param isPressed - whether a line is done with. A row is once all its lines are; until then it counts the others alone,
 *   so what is taken for a recipe is not bought again for another.
 * @returns the rows, each where its first line is.
 */
function rowsOf(items: readonly ShoppingItem[], isPressed: (item: ShoppingItem) => boolean): readonly ShoppingRow[] {
  return [...Map.groupBy(items, ({ name }) => plainOf(name))].map(([key, lines]) => {
    const left = lines.filter(line => !isPressed(line));
    return {
      key,
      ids: lines.map(({ id }) => id),
      pressed: left.length === 0,
      ...wordsOf(left.length > 0 ? left : lines),
    };
  });
}

/**
 * Writes what a row says.
 *
 * @param lines - the lines it counts, all of the same thing.
 * @returns the name, how much in all, and in small the remarks and the recipes. When a single line says which pack to
 *   buy, that is the amount, and the quantity goes in small.
 */
function wordsOf(lines: readonly ShoppingItem[]): Pick<ShoppingRow, 'name' | 'amount' | 'detail'> {
  const measured = lines.filter((line): line is ShoppingItem & { quantity: number } => line.quantity !== undefined);
  const sums = [...Map.groupBy(measured, ({ unit }) => unit).values()].map(same => sumOf(same));
  const words = lines.flatMap(({ quantity, amountText }) => (quantity === undefined && amountText ? amountText : []));
  const amounts = sums.map(sum => ingredientLineOf(sum, 1, false).amount);
  const needed = [...amounts, ...new Set(words)].join(' + ');
  const pack = lines.length === 1 ? lines[0]?.buyAs : undefined;
  const remarks = [
    ...lines.flatMap(({ note }) => note ?? []),
    ...(pack && needed ? [`ne usi ${needed}`] : []),
    ...lines.flatMap(({ recipe }) => recipe?.title ?? []),
  ];
  return {
    // A row has one line at least.
    name: ingredientLineOf((sums[0] ?? lines[0]) as ShoppingItem, 1, false).name,
    amount: pack ?? needed,
    detail: [...new Set(remarks)].join(' · '),
  };
}

/**
 * Adds up the quantities of some lines that count in the same unit.
 *
 * @param lines - the lines, one at least.
 * @returns the first line with the quantity of all of them. What is counted goes up to a whole one, after the sum: half a
 *   lemon for each of two recipes is one lemon, and half for one recipe is one too.
 */
function sumOf(lines: readonly (ShoppingItem & { quantity: number })[]): ShoppingItem {
  const sum = lines.reduce((sofar, { quantity, quantityMax = quantity }) => ({
    ...sofar,
    quantity: sofar.quantity + quantity,
    quantityMax: (sofar.quantityMax ?? sofar.quantity) + quantityMax,
  }));
  return { ...sum, wholeOnly: !CONSTANTS.KITCHEN_MEASURES.some(measure => measure === sum.unit) };
}

/**
 * @param name - a name.
 * @returns the same in small letters with no accents, to tell whether two say the same thing.
 */
function plainOf(name: string): string {
  return name
    .normalize('NFD')
    .replaceAll(/\p{Diacritic}/gu, '')
    .trim()
    .toLowerCase();
}
