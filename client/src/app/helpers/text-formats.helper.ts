import { CONSTANTS } from '@constants';

/** How the pages write numbers and lists in a sentence. */
export const TEXT_FORMATS = {
  /** A number of grams or of kilos: `12,5`, `1,25`. */
  decimal: new Intl.NumberFormat(CONSTANTS.LOCALE, { maximumFractionDigits: 2, useGrouping: false }),
  /** Words joined as a sentence does: «uova, formaggi e legumi». */
  list: new Intl.ListFormat(CONSTANTS.LOCALE, { type: 'conjunction' }),
} as const;
