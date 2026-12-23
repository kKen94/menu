/** One of the choices a filter offers. */
export interface Choice {
  /** Its value in the page's address; empty for the choice that filters nothing. */
  value: string;
  /** Its name, on the button. */
  label: string;
}
