import { z } from 'zod';
import { CONSTANTS } from '@constants';
import { outcomeSchema } from './outcome.schema.ts';
import { wholeNumberSchema } from './whole-number.schema.ts';

/**
 * The Zod schemas of a recipe, which the MCP tools share, so that what one returns has the shape another takes. The
 * descriptions are what Claude reads.
 *
 * They check the types and the values to choose from. The other rules, such as the heat level from 1 to 9, are in the
 * services alone (ADR 0003), which answer a mistake with what to do about it: here `meta()` only shows their limits in
 * the JSON Schema, and checks nothing.
 */

/** A recipe's id (ADR 0016). */
export const recipeIdSchema = z.string().meta({
  description: 'The recipe’s id: lower-case words joined by dashes, such as "cacio-e-pepe". It never changes.',
  pattern: CONSTANTS.RECIPE.ID.PATTERN.source,
  maxLength: CONSTANTS.RECIPE.ID.MAX_LENGTH,
});

/** An ingredient. */
const recipeIngredientSchema = z
  .object({
    name: z.string().describe('The ingredient; in the singular when it is counted, such as "Uovo".'),
    namePlural: z
      .string()
      .nullable()
      .default(null)
      .describe('The name of more than one, for an ingredient that is counted, such as "Uova".'),
    quantity: z
      .number()
      .meta({ exclusiveMinimum: 0 })
      .nullable()
      .default(null)
      .describe('How much, for the recipe’s servings, in the unit given. Empty when it is in words, or unknown.'),
    quantityMax: z
      .number()
      .nullable()
      .default(null)
      .describe('The upper end, when the quantity is a range: 100 for "80 to 100 g".'),
    unit: z
      .enum(CONSTANTS.RECIPE.UNITS)
      .nullable()
      .default(null)
      .describe('The unit of the quantity; "piece" for what is counted.'),
    amountText: z
      .string()
      .nullable()
      .default(null)
      .describe('The amount in words, such as "q.b.", instead of a quantity. It stays the same for other servings.'),
    wholeOnly: z
      .boolean()
      .default(false)
      .describe('Whether it only comes whole, as an egg does: for other servings the quantity is rounded up.'),
    aisle: z
      .enum(CONSTANTS.RECIPE.AISLES)
      .describe(
        'Where it is bought; "at_home" for what the cupboard usually has, "not_bought" for water or leftovers.',
      ),
    buyAs: z
      .string()
      .nullable()
      .default(null)
      .describe('What to buy, when it is not the quantity itself, such as "1 pacco da 1 kg".'),
    note: z.string().nullable().default(null).describe('A remark, such as a substitute or how much the source uses.'),
  })
  .strict();

/** A step. */
const recipeStepSchema = z
  .object({
    section: z
      .string()
      .nullable()
      .default(null)
      .describe(
        'The title of the group of steps this one belongs to, the same on each; empty when there is one group.',
      ),
    kind: z
      .enum(CONSTANTS.RECIPE.STEP_KINDS)
      .default('cook')
      .describe('"taste" for a step that asks to taste and decide; a recipe has at least one.'),
    text: z.string().describe('What to do. The heat level and the cue have fields of their own.'),
    heatLevel: z
      .int()
      .meta({ minimum: CONSTANTS.RECIPE.HEAT_LEVEL.MIN, maximum: CONSTANTS.RECIPE.HEAT_LEVEL.MAX })
      .nullable()
      .default(null)
      .describe('The level of the induction hob, when the step is on the stove.'),
    heatLevelAfter: z
      .int()
      .meta({ minimum: CONSTANTS.RECIPE.HEAT_LEVEL.MIN, maximum: CONSTANTS.RECIPE.HEAT_LEVEL.MAX })
      .nullable()
      .default(null)
      .describe('The level to move to during the step: 7 once the water boils at 9.'),
    cue: z
      .string()
      .nullable()
      .default(null)
      .describe('What to watch for, which says that the step is done, such as "l’aglio sfrigola senza scurire".'),
    durationSeconds: z
      .int()
      .meta({ minimum: CONSTANTS.RECIPE.DURATION_SECONDS.MIN, maximum: CONSTANTS.RECIPE.DURATION_SECONDS.MAX })
      .nullable()
      .default(null)
      .describe('How long it takes, in seconds.'),
    durationMaxSeconds: z
      .int()
      .meta({ minimum: CONSTANTS.RECIPE.DURATION_SECONDS.MIN, maximum: CONSTANTS.RECIPE.DURATION_SECONDS.MAX })
      .nullable()
      .default(null)
      .describe('The upper end, when the duration is a range: 600 for "8 to 10 minutes".'),
  })
  .strict();

/** Something to know about a recipe. */
const recipeNoteSchema = z
  .object({
    title: z.string().nullable().default(null).describe('What the note is about.'),
    text: z.string().nullable().default(null).describe('The note.'),
    items: z.array(z.string()).default([]).describe('The note as a list, such as what to check when buying the fish.'),
  })
  .strict();

/** Where a recipe comes from. */
const recipeSourceSchema = z
  .object({
    label: z.string().describe('The name of the source.'),
    url: z.string().nullable().default(null).describe('Its web address, with https://.'),
  })
  .strict();

/** A protein food a recipe gives. */
const recipeProteinSchema = z
  .object({
    food: z.enum(CONSTANTS.RECIPE.PROTEIN_FOODS).describe('The food.'),
    portions: z.number().meta({
      description:
        'How many portions one person gets, by the CREA guidelines, for whom one is 100 g of raw meat, 150 g of raw ' +
        'fish or 50 g of preserved fish, one egg, 50 g of an aged cheese or 100 g of a fresh one, 50 g of dried ' +
        'legumes or 150 g of cooked ones: 250 g of meat a person are 2.5. An ingredient there only for its flavour ' +
        'is none.',
      exclusiveMinimum: 0,
    }),
  })
  .strict();

/**
 * What a recipe holds besides its id. No field has a default here, so that a change tells a field left out, which stays
 * as it is, from an empty one.
 */
const recipeContentSchema = z
  .object({
    title: z.string().describe('The name of the dish.'),
    subtitle: z.string().nullable().describe('What makes it different, in one line.'),
    cuisine: z.string().nullable().describe('The country the dish comes from, such as "Italia" or "Giappone".'),
    tags: z.array(z.string()).describe('Words to filter by, such as a region or a season.'),
    searchWords: z.array(z.string()).meta({
      description:
        'Ten to twenty words or short phrases, in Italian, that somebody who would be glad to find this recipe may ' +
        'write in the search, and that its title, tags and ingredients do not say. At least one for each of these that ' +
        'has something true to say: the family of its foods ("frutti di mare", "legumi", "carne bianca"); the kind of ' +
        'dish and its other names ("minestra", "stufato", "omelette"); where it comes from ("orientale", "romagnolo"); ' +
        'what it is like ("leggero", "sostanzioso", "cremoso", "piccante", "fresco"); how long it takes ("veloce", "da ' +
        'domenica"); when it is good ("inverno", "cena con amici", "da portare in ufficio"); who can eat it ' +
        '("vegetariano", "vegano", "senza glutine"); how it is cooked ("al forno", "in padella"); what it uses up ' +
        '("svuotafrigo", "pane vecchio"). The app never shows them.',
      minItems: CONSTANTS.RECIPE.SEARCH_WORDS.MIN,
      maxItems: CONSTANTS.RECIPE.SEARCH_WORDS.MAX,
    }),
    track: z.enum(CONSTANTS.RECIPE.TRACKS).nullable().describe('The learning track it is a step of, when it is one.'),
    stimuli: z
      .array(z.enum(CONSTANTS.RECIPE.STIMULI))
      .describe('What it trains: the hands, the palate, the head or the imagination.'),
    audience: z.enum(CONSTANTS.RECIPE.AUDIENCES).describe('Who it is for.'),
    servings: z.int().meta({
      description: 'How many servings the quantities are for.',
      minimum: CONSTANTS.RECIPE.SERVINGS.MIN,
      maximum: CONSTANTS.RECIPE.SERVINGS.MAX,
    }),
    totalMinutes: z.int().meta({
      description: 'The whole time, in minutes, from the first step to the plate.',
      minimum: CONSTANTS.RECIPE.TOTAL_MINUTES.MIN,
      maximum: CONSTANTS.RECIPE.TOTAL_MINUTES.MAX,
    }),
    timeNote: z.string().nullable().describe('What the total does not say, such as how much of it is waiting.'),
    lesson: z.string().nullable().describe('What cooking it teaches.'),
    equipment: z.array(z.string()).describe('The tools it needs that a kitchen may not have at hand.'),
    ingredients: z.array(recipeIngredientSchema).describe('The ingredients, in the order they are used.'),
    steps: z.array(recipeStepSchema).describe('The steps, in order.'),
    notes: z.array(recipeNoteSchema).describe('What else there is to know: variants, leftovers, how to buy.'),
    sources: z.array(recipeSourceSchema).describe('Where the recipe comes from.'),
    proteins: z.array(recipeProteinSchema).describe('The protein foods it gives, each once.'),
    proteinGrams: wholeNumberSchema
      .meta({ minimum: CONSTANTS.RECIPE.PROTEIN_GRAMS.MIN, maximum: CONSTANTS.RECIPE.PROTEIN_GRAMS.MAX })
      .nullable()
      .describe(
        'About how many grams of protein one serving gives, the ones of every ingredient added up, pasta and ' +
          'vegetables too, by the CREA food composition tables. Like the portions, it goes with the quantities: when ' +
          'they change, so does this. Empty when it was not worked out.',
      ),
  })
  .strict();

/** A recipe, whole. */
export const recipeSchema = z.object({ id: recipeIdSchema, ...recipeContentSchema.shape }).strict();

/** A saved recipe, whole, with how it turned out (R5). */
export const savedRecipeSchema = recipeSchema.strip().extend({
  outcomes: z.array(outcomeSchema).describe('How it turned out each day it was made, the last one first.'),
});

/** A new recipe: what can be empty can be left out. */
export const newRecipeSchema = z
  .object({
    ...recipeSchema.shape,
    subtitle: recipeSchema.shape.subtitle.default(null),
    cuisine: recipeSchema.shape.cuisine.default(null),
    tags: recipeSchema.shape.tags.default([]),
    track: recipeSchema.shape.track.default(null),
    stimuli: recipeSchema.shape.stimuli.default([]),
    timeNote: recipeSchema.shape.timeNote.default(null),
    lesson: recipeSchema.shape.lesson.default(null),
    equipment: recipeSchema.shape.equipment.default([]),
    notes: recipeSchema.shape.notes.default([]),
    sources: recipeSchema.shape.sources.default([]),
    proteins: recipeSchema.shape.proteins.default([]),
    proteinGrams: recipeSchema.shape.proteinGrams.default(null),
  })
  .strict();

/** The changes to a saved recipe: its id, and the fields to change. */
export const recipeChangesSchema = z.object({ id: recipeIdSchema, ...recipeContentSchema.partial().shape }).strict();

/** A recipe as a list shows it. Reading a whole recipe through it leaves the other fields out. */
export const recipeSummarySchema = recipeSchema
  .strip()
  .pick({
    id: true,
    title: true,
    subtitle: true,
    cuisine: true,
    tags: true,
    track: true,
    stimuli: true,
    audience: true,
    servings: true,
    totalMinutes: true,
  })
  .extend({
    lastOutcome: outcomeSchema
      .nullable()
      .describe('How it turned out the last day it was made; empty when it never was.'),
  });
