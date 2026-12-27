import { CONSTANTS } from '@constants';
import type { IngredientLine, Measure, RecipeIngredient } from '@models';

/** Writes a number of grams or of kilos: `12,5`, `1,25`. */
const DECIMAL = new Intl.NumberFormat(CONSTANTS.LOCALE, { maximumFractionDigits: 2, useGrouping: false });

/**
 * Writes an ingredient for the servings chosen (R6).
 *
 * @param ingredient - the ingredient, with the quantity for the recipe's own servings.
 * @param factor - the servings chosen, divided by the recipe's own.
 * @param isExact - whether what is measured is written as it is, as for the recipe's own servings; when it is not, it is
 *   rounded.
 * @returns the name and the amount. An amount in words, such as «q.b.», is the same for any servings.
 */
export function ingredientLineOf(
  ingredient: RecipeIngredient,
  factor: number,
  isExact: boolean = factor === 1,
): IngredientLine {
  const { name, namePlural = name, note, quantity, quantityMax = quantity, unit = 'piece', wholeOnly } = ingredient;
  if (quantity === undefined || quantityMax === undefined) {
    return { name: namePlural, note, amount: ingredient.amountText ?? '' };
  }
  const [from, to] = [quantity, quantityMax].map(value =>
    // A tiny margin, so 3 × ⅓ is one egg and not two.
    wholeOnly ? Math.max(1, Math.ceil(value * factor - 1e-9)) : value * factor,
  ) as [number, number];
  if (unit === 'g' || unit === 'ml') {
    return { name: namePlural, note, amount: measureOf([from, to], unit, isExact) };
  }
  const most = fractionOf(to);
  // As it is written, not as it was worked out: 1.05 spoons read «1 cucchiaio».
  const isMany = to > 1 && most !== '1';
  const word = CONSTANTS.UNIT_WORDS[unit][isMany ? 1 : 0];
  return {
    name: isMany ? namePlural : name,
    note,
    amount: `${rangeOf(fractionOf(from), most)} ${word}`.trim(),
  };
}

/**
 * Writes what a scale or a jug measures.
 *
 * @param range - the least and the most, in grams or in millilitres.
 * @param unit - which of the two.
 * @param isExact - whether they are the recipe's own, to write as they are, and not worked out for other servings.
 * @returns the amount with its unit, in kilos or in litres from a thousand up. Worked out, it goes to the nearest 5 from
 *   20 up, and to the nearest one below.
 */
function measureOf(range: readonly [least: number, most: number], unit: Measure, isExact: boolean): string {
  const [least, most] = range.map(value => {
    if (isExact) return value;
    return value >= 20 ? Math.round(value / 5) * 5 : Math.max(1, Math.round(value));
  }) as [number, number];
  const { small, large } = CONSTANTS.MEASURES[unit];
  const [size, word] = most >= 1000 ? [1000, large] : [1, small];
  return `${rangeOf(DECIMAL.format(least / size), DECIMAL.format(most / size))} ${word}`;
}

/**
 * Writes the two ends of a range, or one number when they read the same.
 *
 * @param least - the least, as it is written.
 * @param most - the most, as it is written.
 * @returns the range, such as `2–3`.
 */
function rangeOf(least: string, most: string): string {
  return least === most ? most : `${least}–${most}`;
}

/**
 * Writes a number with the fraction nearest to its decimals, among the ones a kitchen measures.
 *
 * @param value - the number.
 * @returns the number, such as `½` or `2¾`: never less than `⅛`.
 */
export function fractionOf(value: number): string {
  const whole = Math.floor(value + 1e-9);
  const [nearest, sign] = CONSTANTS.FRACTIONS.reduce((best, candidate) =>
    Math.abs(value - whole - candidate[0]) < Math.abs(value - whole - best[0]) ? candidate : best,
  );
  const units = whole + (nearest === 1 ? 1 : 0);
  return `${units || ''}${sign}` || '⅛';
}
