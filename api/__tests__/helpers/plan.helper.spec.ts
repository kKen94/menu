import { describe, expect, it } from 'vitest';
import { planOf } from '@helpers';
import { sampleDish, sampleMeal } from '../support/sample-plan.ts';

describe('Given the planned meals of some days', () => {
  describe('When they are laid out in seven days', () => {
    it('Then each is in its place, and a meal with nothing planned is empty', () => {
      expect.assertions(1);
      const lunch = sampleMeal({ day: '2026-12-31', servings: 1 });
      const dinner = sampleMeal({
        day: '2026-12-31',
        meal: 'dinner',
        servings: 2,
        dishes: [sampleDish({ id: 'stew' }), sampleDish()],
      });

      expect(planOf('2026-12-28', [dinner, lunch]).days).toStrictEqual([
        { day: '2026-12-28', lunch: null, dinner: null },
        { day: '2026-12-29', lunch: null, dinner: null },
        { day: '2026-12-30', lunch: null, dinner: null },
        {
          day: '2026-12-31',
          lunch: { servings: 1, dishes: lunch.dishes },
          dinner: { servings: 2, dishes: dinner.dishes },
        },
        { day: '2027-01-01', lunch: null, dinner: null },
        { day: '2027-01-02', lunch: null, dinner: null },
        { day: '2027-01-03', lunch: null, dinner: null },
      ]);
    });
  });

  describe('When their proteins are counted', () => {
    it('Then the portions of every dish add up, for one person whatever the servings', () => {
      expect.assertions(1);
      const beans = sampleDish({
        id: 'beans',
        proteins: [
          { food: 'legumes', portions: 1 },
          { food: 'cheese', portions: 0.5 },
        ],
      });
      const eggs = sampleDish({ id: 'eggs', proteins: [{ food: 'eggs', portions: 1.5 }] });

      expect(
        planOf('2026-12-28', [
          sampleMeal({ servings: 4, dishes: [beans, eggs] }),
          sampleMeal({ day: '2026-12-29', dishes: [beans] }),
        ]).proteins,
      ).toStrictEqual([
        { food: 'legumes', portions: 2, weekly: 3 },
        { food: 'fish', portions: 0, weekly: 2 },
        { food: 'preserved_fish', portions: 0, weekly: 1 },
        { food: 'white_meat', portions: 0, weekly: 2 },
        { food: 'red_meat', portions: 0, weekly: 1 },
        { food: 'eggs', portions: 1.5, weekly: 3 },
        { food: 'cheese', portions: 1, weekly: 3 },
      ]);
    });
  });
});
