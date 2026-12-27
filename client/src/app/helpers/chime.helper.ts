import { CONSTANTS } from '@constants';

/**
 * Plays the sound of a timer that has ended, once.
 *
 * @param audio - where the page plays its sounds.
 */
export function playChime(audio: AudioContext): void {
  const { NOTES, NOTE_SECONDS, ATTACK_SECONDS, VOLUME, SILENCE } = CONSTANTS.CHIME;
  for (const [frequency, start] of NOTES) {
    const from = audio.currentTime + start;
    const until = from + NOTE_SECONDS;
    const note = new OscillatorNode(audio, { type: 'sine', frequency });
    const volume = new GainNode(audio, { gain: SILENCE });
    volume.gain.setValueAtTime(SILENCE, from);
    volume.gain.exponentialRampToValueAtTime(VOLUME, from + ATTACK_SECONDS);
    volume.gain.exponentialRampToValueAtTime(SILENCE, until);
    note.connect(volume).connect(audio.destination);
    note.start(from);
    note.stop(until);
  }
}
