import type { MealCard } from './meal-card.model';

/** A day of the week, as Settimana shows it. */
export interface WeekDay {
  /** The day, as `YYYY-MM-DD`. */
  day: string;
  /** Its name: `Lun 28`. */
  label: string;
  /** Whether it is today. */
  isToday: boolean;
  /** Whether it is over. */
  isPast: boolean;
  /** Whether the plan is known, and has nothing for it. */
  isEmpty: boolean;
  /** Its lunch and its dinner; nothing until the plan is known. */
  meals?: readonly MealCard[];
}
