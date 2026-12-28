import { and, eq, or, sql } from 'drizzle-orm';
import { plannedDishes, plannedMeals } from '@db';
import { deps } from '@deps';
import type { MealSlot, SavedMeal } from '@models';

/** Reads and writes the meals of the weekly plan. */
export class PlanRepository {
  /**
   * Reads what is planned for some days.
   *
   * @param from - the first day.
   * @param until - the day after the last one.
   * @returns the meals that have a dish, in order, each with its dishes in order and how each turned out that day. One
   * whose recipes were all deleted has none left, and is left out.
   */
  async list(from: string, until: string): Promise<SavedMeal[]> {
    const rows = await deps().database.query.plannedMeals.findMany({
      where: { day: { gte: from, lt: until } },
      orderBy: { day: 'asc', meal: 'asc' },
      with: {
        dishes: {
          columns: {},
          orderBy: { position: 'asc' },
          with: {
            recipe: {
              columns: {
                searchWords: false,
                timeNote: false,
                lesson: false,
                equipment: false,
                proteinGrams: false,
                createdAt: false,
                updatedAt: false,
              },
              with: {
                proteins: { columns: { recipeId: false }, orderBy: { food: 'asc' } },
                outcomes: { columns: { recipeId: false }, orderBy: { day: 'desc' }, limit: 1 },
              },
            },
            outcome: { columns: { recipeId: false } },
          },
        },
      },
    });
    return rows
      .filter(({ dishes }) => dishes.length > 0)
      .map(({ dishes, ...meal }) => ({
        ...meal,
        dishes: dishes.map(({ recipe: { outcomes, ...recipe }, outcome }) => ({
          ...recipe,
          lastOutcome: outcomes[0] ?? null,
          outcome,
        })),
      }));
  }

  /**
   * Says what some meals are from now on, whatever they were: the same call made twice leaves the same plan. One change
   * at a time writes here, so two calls at once do too.
   *
   * @param meals - the meals, already checked by the service: each once, with its servings and the ids of its recipes. One
   * with no recipe is taken out of the plan.
   */
  async put(meals: readonly (MealSlot & { servings: number; recipes: readonly string[] })[]): Promise<void> {
    if (meals.length === 0) return;
    const planned = meals.filter(({ recipes }) => recipes.length > 0);
    await deps().database.transaction(async tx => {
      await tx.execute(sql`lock table ${plannedMeals} in share row exclusive mode`);
      await tx
        .delete(plannedMeals)
        .where(or(...meals.map(({ day, meal }) => and(eq(plannedMeals.day, day), eq(plannedMeals.meal, meal)))));
      if (planned.length === 0) return;
      await tx.insert(plannedMeals).values(planned.map(({ day, meal, servings }) => ({ day, meal, servings })));
      await tx
        .insert(plannedDishes)
        .values(
          planned.flatMap(({ day, meal, recipes }) =>
            recipes.map((recipeId, position) => ({ day, meal, recipeId, position })),
          ),
        );
    });
  }
}

/** The instance the services use. */
export const planRepository = new PlanRepository();
