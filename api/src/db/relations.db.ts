import { defineRelations } from 'drizzle-orm';
import * as schema from './schema.db.ts';

/**
 * How the tables relate, for the relational queries (`database.query.recipes.findMany({ with: { steps: true } })`).
 * Drizzle 1.0 declares every relation here, in one place (ADR 0005); with no tables yet, there is none.
 */
export const relations = defineRelations(schema);
