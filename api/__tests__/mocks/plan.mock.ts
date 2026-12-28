/** A lunch with a side dish. */
export const LUNCH = { day: '2026-12-28', meal: 'lunch', servings: 1, recipes: ['soup', 'toast'] } as const;

/** The dinner of the same day. */
export const DINNER = { day: '2026-12-28', meal: 'dinner', servings: 2, recipes: ['stew'] } as const;

/** What a meal is from now on, as Claude says it: without how many are at the table. */
export const MEAL_CHANGE = { day: '2026-12-28', meal: 'lunch', recipes: ['toast'] };
