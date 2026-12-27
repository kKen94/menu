import { z } from 'zod';
import { CONSTANTS } from '@constants';

/** A day, as the tools take and return it (ADR 0014). Whether it exists is a rule of the services. */
export const daySchema = z.string().meta({
  description: 'A day, as year, month and day, such as "2026-12-28".',
  pattern: CONSTANTS.PLAN.DAY_PATTERN.source,
});
