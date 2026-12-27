import { z } from 'zod';
import { CONSTANTS } from '@constants';
import { daySchema } from './day.schema.ts';
import { outcomeSchema } from './outcome.schema.ts';
import { recipeIdSchema } from './recipe.schema.ts';

/**
 * The Zod schemas of the weekly plan, which its MCP tools share. The descriptions are what Claude reads; the rules, such
 * as a day that exists, are in the service alone, as for a recipe.
 */

/** What a meal is from now on. */
export const mealChangeSchema = z
  .object({
    day: daySchema,
    meal: z.enum(CONSTANTS.PLAN.MEALS).describe('Which meal of that day.'),
    recipes: z
      .array(recipeIdSchema)
      .describe('The ids of the recipes to have, the main dish first, each once. Empty, the meal leaves the plan.'),
    servings: z.int().nullable().default(null).meta({
      description: 'For how many people the meal is; empty, for as many as its first recipe.',
      minimum: CONSTANTS.RECIPE.SERVINGS.MIN,
      maximum: CONSTANTS.RECIPE.SERVINGS.MAX,
    }),
  })
  .strict();

/** What is planned for a meal, as Claude reads it. */
const plannedMealSchema = z.object({
  servings: z.int().describe('For how many people it is.'),
  dishes: z
    .array(
      z.object({
        id: recipeIdSchema,
        title: z.string().describe('The name of the dish.'),
        outcome: outcomeSchema
          .omit({ day: true })
          .extend({ note: z.string().optional().describe('A few words, when there are any.') })
          .optional()
          .describe('How it turned out that day; left out until somebody says so.'),
      }),
    )
    .describe('Its dishes, the main one first.'),
});

/** A week of the plan, as Claude reads it. */
export const planSchema = z.object({
  days: z
    .array(
      z.object({
        day: daySchema,
        lunch: plannedMealSchema.optional().describe('What is planned for lunch; left out when nothing is.'),
        dinner: plannedMealSchema.optional().describe('What is planned for dinner; left out when nothing is.'),
      }),
    )
    .describe('The seven days, from Monday to Sunday.'),
  proteins: z
    .array(
      z.object({
        food: z.enum(CONSTANTS.RECIPE.PROTEIN_FOODS).describe('The protein food.'),
        portions: z.number().describe('How many portions the week gives one person.'),
        weekly: z.number().describe('How many the CREA guidelines suggest a week.'),
      }),
    )
    .describe('The protein foods of the guidelines, also the ones the week has none of.'),
});
