import config from '../../../drizzle.config.ts';

/**
 * drizzle.config.ts pointed at a schema with one table the migrations do not have, so the fixture goes through the same
 * settings as the real check: `migrations.spec.ts` runs `drizzle-kit generate --explain` with it, to see that the
 * comparison reports a change.
 */
export default { ...config, schema: './__tests__/architecture/fixtures/one-more-table.schema.ts' };
