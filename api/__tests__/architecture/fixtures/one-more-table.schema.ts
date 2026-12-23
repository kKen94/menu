import { integer, snakeCase } from 'drizzle-orm/pg-core';

/**
 * The api's schema with one table more, which the migrations do not have: one-more-table.config.ts points drizzle-kit at
 * it. Never imported by the api.
 */
export * from '../../../src/db/schema.db.ts';

export const probe = snakeCase.table('probe', { id: integer().primaryKey(), cookingMinutes: integer() });
