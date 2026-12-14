import { integer, snakeCase } from 'drizzle-orm/pg-core';

/**
 * A schema with one table the migrations do not have, which one-more-table.config.ts points drizzle-kit at. Never
 * imported by the api.
 */
export const probe = snakeCase.table('probe', { id: integer().primaryKey(), cookingMinutes: integer() });
