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
 * Prepares a text for the search by words. What comes after "senza" joins it in one word, so that a dish "senza carne"
 * is found by who writes the same, and never by who looks for "carne". "Senza carne né pesce" leaves out both.
 *
 * @param text - an expression; or a value, which goes to the database as a parameter.
 * @returns the expression.
 */
export function searchableText(text: SQLWrapper | string): SQL {
  const eachOne = sql`regexp_replace(${plainText(text)}, '\\msenza\\s+(\\w+)\\s+(?:ne|o)\\s+', 'senza \\1 senza ', 'g')`;
  return sql`regexp_replace(${eachOne}, '\\msenza\\s+(\\w+)', 'senza\\1', 'g')`;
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

/**
 * Picks how a value is written in most of the rows of a group, where {@link plainText} groups the spellings that differ
 * only in capitals and accents.
 *
 * @param text - the column or the expression grouped by.
 * @returns the expression, which aggregates the group.
 */
export function mostUsedSpelling(text: SQLWrapper): SQL<string> {
  return sql<string>`mode() within group (order by ${text})`;
}

/**
 * Orders the groups of a value, whatever its capitals and accents, from the one with the most rows to the one with the
 * fewest, and in the order of the alphabet those with as many.
 *
 * @param text - the column or the expression grouped by.
 * @returns what to order by.
 */
export function mostUsedFirst(text: SQLWrapper): SQL[] {
  return [sql`count(*) desc`, sql`${plainText(text)} asc`];
}
