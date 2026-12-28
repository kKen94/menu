import { describe, expect, it } from 'vitest';
import { mealChangeSchema } from '@schemas';
import { MEAL_CHANGE } from '../mocks/plan.mock.ts';

describe('Given the schema of what a meal is from now on', () => {
  describe('When the servings are left out', () => {
    it('Then they are empty, for the service to choose', () => {
      expect.assertions(1);

      expect(mealChangeSchema.parse(MEAL_CHANGE)).toStrictEqual({ ...MEAL_CHANGE, servings: null });
    });
  });

  describe('When something in it does not exist', () => {
    it.each([
      ['a meal', { ...MEAL_CHANGE, meal: 'breakfast' }, ['meal']],
      ['a field', { ...MEAL_CHANGE, dishes: [] }, []],
      ['the list of the recipes', { day: MEAL_CHANGE.day, meal: MEAL_CHANGE.meal }, ['recipes']],
    ])('Then %s is refused, with the place where it is', (_case, input, path) => {
      expect.assertions(1);

      expect(mealChangeSchema.safeParse(input).error?.issues).toMatchObject([{ path }]);
    });
  });
});
