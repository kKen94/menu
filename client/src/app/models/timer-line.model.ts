/** A timer as the app shows it now. */
export interface TimerLine {
  id: string;
  recipeId: string;
  /** The step it is for: its number in the recipe, from 1. */
  step: number;
  /** What it is for: the step, and the recipe. */
  label: string;
  /** How long it still has, such as `7:59`; once it has ended, how long ago. */
  left: string;
  state: 'running' | 'paused' | 'ended';
  /** Whether it is the iPhone that rings. */
  onPhone: boolean;
}
