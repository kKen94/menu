import { defineConfig } from 'drizzle-kit';

/**
 * drizzle-kit's settings: where the schema is and where the generated migrations go (ADR 0005). Generating a migration
 * compares the schema with the last snapshot in the migrations folder, so it needs no database and no password here.
 */
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.db.ts',
  out: './src/db/migrations',
});
