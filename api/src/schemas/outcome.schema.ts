import { z } from 'zod';
import { CONSTANTS } from '@constants';
import { daySchema } from './day.schema.ts';

/** How a recipe turned out on a day it was made (E1, E2). The descriptions are what Claude reads. */
export const outcomeSchema = z.object({
  day: daySchema,
  rating: z
    .enum(CONSTANTS.OUTCOME.RATINGS)
    .describe('How it turned out: "good" as it is, "ok" for all right, "redo" to do again in another way.'),
  note: z.string().nullable().describe('A few words, in Italian, such as what to change the next time.'),
});
