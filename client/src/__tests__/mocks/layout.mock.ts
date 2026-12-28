/**
 * The recipe on a phone, in pixels from the top of the page: where its two halves start, and the tabs right above them;
 * once the page scrolls, the tabs stay at `STOP` from the top of the screen.
 */
export const PHONE_LAYOUT = { HALVES: 400, GAP: 14, TABS_HEIGHT: 52, STOP: 66 } as const;

/** The scroll at which the halves start right under the tabs. */
export const TOP_OF_HALVES = PHONE_LAYOUT.HALVES - PHONE_LAYOUT.GAP - PHONE_LAYOUT.TABS_HEIGHT - PHONE_LAYOUT.STOP;
