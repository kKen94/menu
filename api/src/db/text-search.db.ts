import { type SQL, type SQLWrapper, sql } from 'drizzle-orm';

/**
 * Takes the capitals and the accents off a text, so that two texts can be compared by their letters alone.
 *
 * @param text - a column or an expression; or a value, which goes to the database as a parameter.
 * @returns the expression.
 */
export function plainText(text: SQLWrapper | string): SQL {
  return sql`unaccent(lower(${text}))`;
}

/**
 * Looks for a text inside another, whatever their capitals and accents.
 *
 * @param text - the column or the expression to look in.
 * @param part - the text to look for, taken as it is: `%` and `_` stand for themselves.
 * @returns the condition.
 */
export function containsText(text: SQLWrapper, part: string): SQL {
  return sql`strpos(${plainText(text)}, ${plainText(part)}) > 0`;
}
