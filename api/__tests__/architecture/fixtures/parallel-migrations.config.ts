import config from '../../../drizzle.config.ts';

/**
 * drizzle.config.ts pointed at a migrations folder that two branches could leave behind: two migrations from the same
 * parent, one adding the column `servings` as a number and one as text. drizzle-kit generated all three; none is
 * written by hand. `migrations.spec.ts` runs `drizzle-kit check` with it, to see that the check reports the conflict.
 */
export default { ...config, out: './__tests__/architecture/fixtures/parallel-migrations' };
