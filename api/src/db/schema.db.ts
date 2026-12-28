import {
  bigint,
  boolean,
  date,
  doublePrecision,
  foreignKey,
  integer,
  pgEnum,
  primaryKey,
  smallint,
  snakeCase,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { CONSTANTS } from '@constants';

/**
 * The database's tables, written in TypeScript: drizzle-kit generates the SQL migrations from this file
 * (drizzle.config.ts), and the repositories query the tables through it. Each is declared with `snakeCase.table`, so a
 * `totalMinutes` field is a `total_minutes` column.
 *
 * The rules on the values, such as the heat level from 1 to 9, are in the services alone (ADR 0003): here a column only
 * says its type, whether it can be empty and, for an enum, the values it chooses from.
 */

export const stimulus = pgEnum('stimulus', CONSTANTS.RECIPE.STIMULI);
export const track = pgEnum('track', CONSTANTS.RECIPE.TRACKS);
export const audience = pgEnum('audience', CONSTANTS.RECIPE.AUDIENCES);
export const aisle = pgEnum('aisle', CONSTANTS.RECIPE.AISLES);
export const unit = pgEnum('unit', CONSTANTS.RECIPE.UNITS);
export const stepKind = pgEnum('step_kind', CONSTANTS.RECIPE.STEP_KINDS);
export const proteinFood = pgEnum('protein_food', CONSTANTS.RECIPE.PROTEIN_FOODS);
export const shoppingStatus = pgEnum('shopping_status', CONSTANTS.SHOPPING.STATUSES);
export const meal = pgEnum('meal', CONSTANTS.PLAN.MEALS);
export const rating = pgEnum('rating', CONSTANTS.OUTCOME.RATINGS);

/**
 * The recipes, each with what it holds once. What it holds many of is in the tables below, one row each, and those whose
 * order matters are numbered by `position`.
 */
export const recipes = snakeCase.table('recipes', {
  id: text().primaryKey(),
  title: text().notNull(),
  subtitle: text(),
  cuisine: text(),
  tags: text().array().notNull(),
  searchWords: text().array().notNull().default([]),
  track: track(),
  stimuli: stimulus().array().notNull(),
  audience: audience().notNull(),
  servings: smallint().notNull(),
  totalMinutes: smallint().notNull(),
  timeNote: text(),
  lesson: text(),
  equipment: text().array().notNull(),
  proteinGrams: smallint(),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

/** The ingredients of each recipe, for its base servings. */
export const recipeIngredients = snakeCase.table(
  'recipe_ingredients',
  {
    recipeId: text()
      .notNull()
      .references(() => recipes.id, { onDelete: 'cascade' }),
    position: smallint().notNull(),
    name: text().notNull(),
    namePlural: text(),
    quantity: doublePrecision(),
    quantityMax: doublePrecision(),
    unit: unit(),
    amountText: text(),
    wholeOnly: boolean().notNull(),
    aisle: aisle().notNull(),
    buyAs: text(),
    note: text(),
  },
  table => [primaryKey({ columns: [table.recipeId, table.position] })],
);

/** The steps of each recipe. */
export const recipeSteps = snakeCase.table(
  'recipe_steps',
  {
    recipeId: text()
      .notNull()
      .references(() => recipes.id, { onDelete: 'cascade' }),
    position: smallint().notNull(),
    section: text(),
    kind: stepKind().notNull(),
    text: text().notNull(),
    heatLevel: smallint(),
    heatLevelAfter: smallint(),
    cue: text(),
    durationSeconds: integer(),
    durationMaxSeconds: integer(),
  },
  table => [primaryKey({ columns: [table.recipeId, table.position] })],
);

/** What there is to know about each recipe. */
export const recipeNotes = snakeCase.table(
  'recipe_notes',
  {
    recipeId: text()
      .notNull()
      .references(() => recipes.id, { onDelete: 'cascade' }),
    position: smallint().notNull(),
    title: text(),
    text: text(),
    items: text().array().notNull(),
  },
  table => [primaryKey({ columns: [table.recipeId, table.position] })],
);

/** Where each recipe comes from. */
export const recipeSources = snakeCase.table(
  'recipe_sources',
  {
    recipeId: text()
      .notNull()
      .references(() => recipes.id, { onDelete: 'cascade' }),
    position: smallint().notNull(),
    label: text().notNull(),
    url: text(),
  },
  table => [primaryKey({ columns: [table.recipeId, table.position] })],
);

/** The protein foods each recipe gives one person, each once. */
export const recipeProteins = snakeCase.table(
  'recipe_proteins',
  {
    recipeId: text()
      .notNull()
      .references(() => recipes.id, { onDelete: 'cascade' }),
    food: proteinFood().notNull(),
    portions: doublePrecision().notNull(),
  },
  table => [primaryKey({ columns: [table.recipeId, table.food] })],
);

/** How each recipe turned out (ADR 0020), once for each day it was made, which has no time (ADR 0014). */
export const outcomes = snakeCase.table(
  'outcomes',
  {
    recipeId: text()
      .notNull()
      .references(() => recipes.id, { onDelete: 'cascade' }),
    day: date({ mode: 'string' }).notNull(),
    rating: rating().notNull(),
    note: text(),
  },
  table => [primaryKey({ columns: [table.recipeId, table.day] })],
);

/**
 * The lines of the shopping list (ADR 0018), numbered as they are added. One is an ingredient of a recipe, with the
 * quantity for the servings asked, or something written by itself, which has neither a recipe nor servings.
 */
export const shoppingItems = snakeCase.table('shopping_items', {
  id: bigint({ mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  recipeId: text().references(() => recipes.id, { onDelete: 'cascade' }),
  servings: smallint(),
  name: text().notNull(),
  namePlural: text(),
  quantity: doublePrecision(),
  quantityMax: doublePrecision(),
  unit: unit(),
  amountText: text(),
  wholeOnly: boolean().notNull(),
  aisle: aisle().notNull(),
  buyAs: text(),
  note: text(),
  status: shoppingStatus().notNull(),
});

/**
 * The meals of the weekly plan that have something in them (ADR 0019): a day, which has no time (ADR 0014), one of its
 * meals, and for how many people it is.
 */
export const plannedMeals = snakeCase.table(
  'planned_meals',
  {
    day: date({ mode: 'string' }).notNull(),
    meal: meal().notNull(),
    servings: smallint().notNull(),
  },
  table => [primaryKey({ columns: [table.day, table.meal] })],
);

/** The dishes of each planned meal, each once, the main one first. */
export const plannedDishes = snakeCase.table(
  'planned_dishes',
  {
    day: date({ mode: 'string' }).notNull(),
    meal: meal().notNull(),
    recipeId: text()
      .notNull()
      .references(() => recipes.id, { onDelete: 'cascade' }),
    position: smallint().notNull(),
  },
  table => [
    primaryKey({ columns: [table.day, table.meal, table.recipeId] }),
    foreignKey({ columns: [table.day, table.meal], foreignColumns: [plannedMeals.day, plannedMeals.meal] }).onDelete(
      'cascade',
    ),
  ],
);

/** The alarms of the timers that are running (ADR 0022): when each rings, and the notification that says so. */
export const alarms = snakeCase.table('alarms', {
  id: uuid().primaryKey(),
  title: text().notNull(),
  body: text().notNull(),
  path: text().notNull(),
  ringsAt: timestamp({ withTimezone: true }).notNull(),
});

/** The phones and the computers that want the notifications (ADR 0022), with what the browser of each gives for it. */
export const pushDevices = snakeCase.table('push_devices', {
  endpoint: text().primaryKey(),
  p256dh: text().notNull(),
  auth: text().notNull(),
  origin: text().notNull(),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

/**
 * The keys the api signs its notifications with (ADR 0022): a single row, the first. They are beside the devices because
 * each device takes the notifications signed with these keys alone: a copy of the database restored elsewhere has both.
 */
export const pushKeys = snakeCase.table('push_keys', {
  id: smallint().primaryKey().default(1),
  publicKey: text().notNull(),
  privateKey: text().notNull(),
});

/**
 * Where Home Assistant hears of the timers (ADR 0024): a single row, the first, while it is connected. The address is a
 * secret, since whoever knows it can write there: the api never sends it back, nor logs it.
 */
export const homeWebhooks = snakeCase.table('home_webhooks', {
  id: smallint().primaryKey().default(1),
  address: text().notNull(),
});
