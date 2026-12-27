/** What the app writes down for itself before it starts again on another release. */
export interface Restart {
  /** The release it starts again for. */
  release: string;
  /** How far down the page is, in pixels. */
  top: number;
}
