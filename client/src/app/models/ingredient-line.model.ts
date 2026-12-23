/** An ingredient in words, for the servings chosen. */
export interface IngredientLine {
  /** Its name, singular or plural as its quantity asks. */
  name: string;
  /** What to know about it, in small. */
  note?: string;
  /** How much of it; empty when the recipe does not say. */
  amount: string;
}
