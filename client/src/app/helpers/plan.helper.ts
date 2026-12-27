import { CONSTANTS } from '@constants';
import type {
  CuisineCount,
  MealCard,
  MealChange,
  MealSlot,
  Plan,
  PlanProtein,
  PlannedMeal,
  ProteinRow,
  Recipe,
  RecipeToBuy,
  TodayMenu,
  WeekDay,
} from '@models';
import { fractionOf } from './amounts.helper';
import { addDays, dayLabelOf, nearDayLabelOf, romeDayOf, romeHourOf, shortDayLabelOf } from './days.helper';
import { recipeFactsOf } from './recipe-header.helper';

/**
 * Lays out the days of a week as Settimana shows them.
 *
 * @param monday - the first day.
 * @param plan - what is known of the plan: a day it does not have is still to come.
 * @param today - today, in Rome.
 * @returns the seven days, each with its meals once they are known.
 */
export function weekDaysOf(monday: string, plan: Plan | undefined, today: string): readonly WeekDay[] {
  return Array.from({ length: CONSTANTS.WEEK_DAYS }, (_day, index) => {
    const day = addDays(monday, index);
    const planned = plan?.days.find(known => known.day === day);
    return {
      day,
      label: shortDayLabelOf(day),
      isToday: day === today,
      isPast: day < today,
      isEmpty: planned !== undefined && !planned.lunch && !planned.dinner,
      meals: planned && CONSTANTS.MEALS.map(meal => mealCardOf({ day, meal }, planned[meal])),
    };
  });
}

/**
 * Lays out a meal as the pages show it.
 *
 * @param slot - its place in the plan.
 * @param planned - what is planned there; nothing when nothing is.
 * @returns the meal.
 */
export function mealCardOf({ day, meal }: MealSlot, planned?: PlannedMeal): MealCard {
  const { label, the, at, path } = CONSTANTS.MEAL_WORDS[meal];
  const dishes = planned?.dishes ?? [];
  const [main, ...sides] = dishes;
  return {
    day,
    meal,
    label,
    name: `${the} di ${dayLabelOf(day)}`,
    when: `${shortDayLabelOf(day)} ${at}`,
    path: `/settimana/${day}/${path}`,
    servings: planned?.servings ?? 0,
    dishes,
    main,
    sides,
    facts: main ? recipeFactsOf(main).join(' · ') : '',
  };
}

/**
 * Lays out the seven days from yesterday as Oggi shows them.
 *
 * @param plan - the seven days.
 * @param moment - now, from the clock.
 * @param asked - the paths of yesterday's meals to show, among the ones that are over.
 * @returns the meal to cook next, the ones after it, today's others and the ones to say how they turned out.
 */
export function todayMenuOf(plan: Plan, moment: Date, asked: readonly string[]): TodayMenu {
  const today = romeDayOf(moment);
  const meals = mealsOf(plan).map(card => ({
    ...card,
    near: `${nearDayLabelOf(card.day, today)} ${CONSTANTS.MEAL_WORDS[card.meal].at}`,
  }));
  const [next, ...after] = meals.filter(card => card.main && !isOver(card, moment));
  const ofToday = meals.filter(({ day }) => day === today);
  return {
    next,
    after: after.slice(0, CONSTANTS.MEALS_AHEAD),
    done: meals
      .filter(card => card.main && isOver(card, moment) && (card.day === today || asked.includes(card.path)))
      .reverse(),
    empty: ofToday.filter(card => !card.main && !isOver(card, moment)),
  };
}

/**
 * The meals nobody has said anything of yet.
 *
 * @param plan - some days of the plan; none while they are on their way.
 * @returns the paths of the ones whose main dish has no outcome.
 */
export function unratedMealsOf(plan: Plan = { days: [], proteins: [] }): readonly string[] {
  return mealsOf(plan)
    .filter(({ main }) => main && !main.outcome)
    .map(({ path }) => path);
}

/**
 * Puts in the plan how a recipe turned out.
 *
 * @param plan - some days of the plan.
 * @param recipe - the recipe, with its outcomes.
 * @returns the same days, where its dishes have the outcomes of their day, and the last one.
 */
export function ratedPlanOf(plan: Plan, { id, outcomes, lastOutcome }: Recipe): Plan {
  const rate = (day: string, planned?: PlannedMeal): PlannedMeal | undefined =>
    planned && {
      ...planned,
      dishes: planned.dishes.map(dish =>
        dish.id === id ? { ...dish, lastOutcome, outcome: outcomes.find(known => known.day === day) } : dish,
      ),
    };
  const days = plan.days.map(({ day, lunch, dinner }) => ({ day, lunch: rate(day, lunch), dinner: rate(day, dinner) }));
  return { ...plan, days };
}

/**
 * The recipes of a week still to cook, to buy for.
 *
 * @param plan - the week.
 * @param moment - now, from the clock.
 * @returns each recipe once, in the order of the meals. One planned more than once counts the servings of every meal, up
 *   to the most a shopping list takes.
 */
export function recipesToBuyOf(plan: Plan, moment: Date): readonly RecipeToBuy[] {
  const uses = mealsOf(plan)
    .filter(card => !isOver(card, moment))
    .flatMap(({ dishes, servings, when }) => dishes.map(({ id, title }) => ({ id, title, servings, when })));
  return [...Map.groupBy(uses, ({ id }) => id).values()].map(same =>
    same.reduce((sofar, use) => ({
      ...sofar,
      servings: Math.min(sofar.servings + use.servings, CONSTANTS.SERVINGS.MAX),
      when: `${sofar.when}, ${use.when}`,
    })),
  );
}

/**
 * Counts the cuisines of a week: its variety, at a glance.
 *
 * @param plan - the week.
 * @returns the cuisines of its main dishes, the most frequent first.
 */
export function cuisinesOf(plan: Plan): readonly CuisineCount[] {
  const cuisines = mealsOf(plan).flatMap(({ main }) => main?.cuisine ?? []);
  return [...Map.groupBy(cuisines, cuisine => cuisine)]
    .map(([cuisine, meals]) => ({ cuisine, meals: meals.length }))
    .sort((one, other) => other.meals - one.meals);
}

/**
 * Lays out the proteins of a week as its bars show them.
 *
 * @param proteins - the portions the week gives, beside the suggested ones.
 * @returns a row for each food.
 */
export function proteinRowsOf(proteins: readonly PlanProtein[]): readonly ProteinRow[] {
  return proteins.map(({ food, portions, weekly }) => ({
    label: CONSTANTS.PROTEIN_LABELS[food],
    amount: `${portions === 0 ? 0 : fractionOf(portions)} su ${weekly}`,
    percent: Math.min(100, Math.round((portions / weekly) * 100)),
  }));
}

/**
 * Says what putting something in a meal did.
 *
 * @param title - what was put there.
 * @param target - the meal, as it was before.
 * @param isSwap - whether what was there has gone where the other came from, and not out of the plan.
 * @returns what happened, in words.
 */
export function placedTextOf(title: string, { main, when }: MealCard, isSwap: boolean): string {
  if (!main) return `${title}: ora è ${when}`;
  return isSwap ? `Scambiati: ${title} e ${main.title}` : `${title}: ora è ${when}, al posto di ${main.title}`;
}

/**
 * What it takes for a meal to have what a card has: its own card brings it back to what it was.
 *
 * @param slot - the meal's place in the plan.
 * @param card - the card with what to have there.
 * @returns the change.
 */
export function mealChangeOf({ day, meal }: MealSlot, { servings, dishes }: MealCard): MealChange {
  return { day, meal, recipes: dishes.map(({ id }) => id), servings: dishes.length > 0 ? servings : undefined };
}

/**
 * The meals of some days, also the ones with nothing planned.
 *
 * @param plan - the days.
 * @returns the meals, in order.
 */
function mealsOf(plan: Plan): readonly MealCard[] {
  return plan.days.flatMap(planned =>
    CONSTANTS.MEALS.map(meal => mealCardOf({ day: planned.day, meal }, planned[meal])),
  );
}

/**
 * Whether a meal is over.
 *
 * @param slot - its place in the plan.
 * @param moment - now, from the clock.
 * @returns whether its day has passed, or its hour today.
 */
function isOver({ day, meal }: MealSlot, moment: Date): boolean {
  const today = romeDayOf(moment);
  return day < today || (day === today && romeHourOf(moment) >= CONSTANTS.MEAL_ENDS[meal]);
}
