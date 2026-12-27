import { z } from 'zod';
import { CONSTANTS } from '@constants';
import { recipeIdSchema } from './recipe.schema.ts';

/**
 * The Zod schemas of the shopping list, which its MCP tools share. The descriptions are what Claude reads; the rules, such
 * as the servings from 1 to 20, are in the service alone, as for a recipe.
 */

/** What goes in the list. */
export const shoppingAdditionsSchema = z
  .object({
    recipes: z
      .array(
        z
          .object({
            id: recipeIdSchema,
            servings: z.int().meta({
              description: 'How many servings to buy for: the quantities follow.',
              minimum: CONSTANTS.RECIPE.SERVINGS.MIN,
              maximum: CONSTANTS.RECIPE.SERVINGS.MAX,
            }),
          })
          .strict(),
      )
      .default([])
      .describe('The saved recipes whose ingredients go in the list, each once.'),
    items: z
      .array(
        z
          .object({
            name: z.string().describe('What to buy, in Italian, as the list shows it, such as "Pomodori pelati".'),
            amountText: z
              .string()
              .nullable()
              .default(null)
              .describe('How much, in words, such as "1 lattina da 400 g".'),
            aisle: z
              .enum(CONSTANTS.RECIPE.AISLES)
              .exclude(['not_bought'])
              .nullable()
              .default(null)
              .describe(
                'Where it is bought; "at_home" for something to check at home first. Empty, it is where most recipes ' +
                  'say, or on the shelves.',
              ),
            note: z.string().nullable().default(null).describe('A remark, such as what it is for or a substitute.'),
          })
          .strict(),
      )
      .default([])
      .describe('Other things to buy, each once: what a recipe does not have, or what is for no recipe.'),
  })
  .strict();

/** The list, as Claude reads it: a field with nothing in it is left out, and so is what only the app needs. */
export const shoppingListSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.int().describe('The id of the line, which remove_from_shopping_list takes.'),
        name: z.string().describe('What to buy.'),
        quantity: z.number().optional().describe('How much, for the servings of its recipe, not rounded.'),
        quantityMax: z.number().optional().describe('The upper end, when the quantity is a range.'),
        unit: z.enum(CONSTANTS.RECIPE.UNITS).optional().describe('The unit of the quantity.'),
        amountText: z.string().optional().describe('The amount in words, instead of a quantity.'),
        aisle: z.enum(CONSTANTS.RECIPE.AISLES).describe('Where it is bought, or "at_home".'),
        buyAs: z.string().optional().describe('What to buy, when it is not the quantity itself.'),
        note: z.string().optional().describe('A remark.'),
        status: z
          .enum(CONSTANTS.SHOPPING.STATUSES)
          .describe('"to_check" for what is usually at home, "to_buy", or "taken" once it is.'),
        recipe: z
          .object({
            id: recipeIdSchema,
            title: z.string().describe('The name of the dish.'),
            servings: z.int().describe('The servings the quantity is for.'),
          })
          .optional()
          .describe('The recipe it is for; none for something added by itself.'),
      }),
    )
    .describe('The lines, in the order they were added.'),
});

/** How many lines the list has. Reading the whole list through it leaves the lines out. */
export const shoppingCountsSchema = z.object({
  toCheck: z.int().describe('How many lines are to check at home.'),
  toBuy: z.int().describe('How many are to buy.'),
  taken: z.int().describe('How many are already taken.'),
});
