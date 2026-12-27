import { describe, expect, it } from 'vitest';
import { mealChangeSchema } from '@schemas';

describe('Given the schema of what a meal is from now on', () => {
  const change = { day: '2026-12-28', meal: 'lunch', recipes: ['toast'] };

  describe('When the servings are left out', () => {
    it('Then they are empty, for the service to choose', () => {
      expect.assertions(1);

      expect(mealChangeSchema.parse(change)).toStrictEqual({ ...change, servings: null });
    });
  });

  describe('When something in it does not exist', () => {
    it.each([
      ['a meal', { ...change, meal: 'breakfast' }, ['meal']],
      ['a field', { ...change, dishes: [] }, []],
      ['the list of the recipes', { day: change.day, meal: change.meal }, ['recipes']],
    ])('Then %s is refused, with the place where it is', (_case, input, path) => {
      expect.assertions(1);

      expect(mealChangeSchema.safeParse(input).error?.issues).toMatchObject([{ path }]);
    });
  });
});
