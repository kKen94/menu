/** The timer of a step (C2), as the browser keeps it. The time left comes from the clock: nothing counts it down. */
export interface Timer {
  /** A UUID, which its alarm in the api has too. */
  id: string;
  recipeId: string;
  recipeTitle: string;
  /** The step it is for: its number in the recipe, from 1. */
  step: number;
  /** What the step is about, in its own first words. */
  label: string;
  /** When it ends, in milliseconds since 1970; while it is paused, when it would have. */
  endsAt: number;
  /** When it was paused, in milliseconds since 1970; null while it runs. */
  pausedAt: number | null;
  /** Whether the iPhone has it too, and rings for it in place of the app (ADR 0029). */
  onPhone: boolean;
}
