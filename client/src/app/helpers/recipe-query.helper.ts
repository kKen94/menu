import { CONSTANTS } from '@constants';
import type { Choice, FilterRow, RecipeFilters, RecipeQuery } from '@models';

/**
 * Reads the filters of Ricette from the page's address, which anybody can write: a filter that is blank, given twice, or
 * whose value is not one of its choices is left out, as if it were not there.
 *
 * @param params - the address's parameters.
 * @returns the filters in use.
 */
export function recipeQueryOf(params: Readonly<Record<string, unknown>>): RecipeQuery {
  const textOf = (name: keyof RecipeQuery): string | undefined => {
    const value = params[name];
    return typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined;
  };
  const known = Object.fromEntries(
    CONSTANTS.FILTER_ROWS.map(({ param, choices }) => [
      param,
      choices.map(({ value }): string => value).find(value => value !== '' && value === textOf(param)),
    ]),
  );
  const query = { cerca: textOf('cerca'), cucina: textOf('cucina'), tipo: textOf('tipo'), ...known };
  return Object.fromEntries(Object.entries(query).filter(([, value]) => value !== undefined));
}

/**
 * The filters as the api takes them.
 *
 * @param query - the filters in the page's address.
 * @returns the api's filters: always the same fields in the same order, those not in use without a value.
 */
export function recipeFiltersOf(query: RecipeQuery): RecipeFilters {
  return {
    words: query.cerca,
    cuisine: query.cucina,
    tag: query.tipo,
    maxMinutes: query.minuti === undefined ? undefined : Number(query.minuti),
    audience: query.per,
    stimulus: query.allena,
    status: query.stato,
  };
}

/**
 * The filters of Ricette, each with its choices, in the order of the page. The cuisines and the tags are the ones the
 * recipes have, and the one in use: it shows before the recipes arrive, and when no recipe has it.
 *
 * @param query - the filters in the page's address.
 * @param cuisines - the cuisines of the recipes, in the order to show them.
 * @param tags - the tags of the recipes, in the order to show them.
 * @returns a row for each filter.
 */
export function filterRowsOf(
  query: RecipeQuery,
  cuisines: readonly string[] = [],
  tags: readonly string[] = [],
): readonly FilterRow[] {
  const choicesOf = (all: string, values: readonly string[], used: string | undefined): Choice[] => [
    { value: '', label: all },
    ...values.map(value => ({ value, label: value })),
    ...(used === undefined || values.includes(used) ? [] : [{ value: used, label: used }]),
  ];
  return [
    { param: 'cucina', label: 'Cucina', choices: choicesOf('Tutte', cuisines, query.cucina) },
    { param: 'tipo', label: 'Tipo', choices: choicesOf('Tutti', tags, query.tipo) },
    ...CONSTANTS.FILTER_ROWS,
  ];
}
