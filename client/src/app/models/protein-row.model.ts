/** A protein food of the week, as its bar shows it. */
export interface ProteinRow {
  /** Its name. */
  label: string;
  /** How many portions there are, out of how many: `2 su 3`. */
  amount: string;
  /** How much of the bar is full, in hundredths. */
  percent: number;
}
