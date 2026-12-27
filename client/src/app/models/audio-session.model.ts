/** A browser that lets a page say what its sounds are for (the Audio Session API): Safari does. */
export interface AudioSessionHolder {
  /** What the sounds are for: `playback` is what the person has asked to hear; `auto` leaves it to the browser. */
  audioSession?: { type: 'auto' | 'playback' };
}
