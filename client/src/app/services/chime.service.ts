import { DOCUMENT, Injectable, computed, effect, inject } from '@angular/core';
import { CONSTANTS } from '@constants';
import { playChime } from '@helpers';
import type { AudioSessionHolder } from '@models';
import { TimerService } from './timer.service';

/** The sound of a timer that has ended, for as long as the app is open (C3): it comes back until somebody stops it. */
@Injectable({ providedIn: 'root' })
export class ChimeService {
  private readonly page = inject(DOCUMENT).defaultView;
  private readonly timers = inject(TimerService);
  private audio: AudioContext | undefined;

  constructor() {
    effect(onCleanup => {
      if (!this.timers.ringing()) return;
      this.play();
      const again = setInterval(() => this.play(), CONSTANTS.CHIME.EVERY_MS);
      onCleanup(() => {
        clearInterval(again);
        this.useSessionFor('auto');
      });
    });
    // With no timer there is nothing to play: a sound left ready keeps the audio of the phone on.
    const isNeeded = computed(() => this.timers.timers().length > 0);
    effect(() => {
      if (!isNeeded()) void this.audio?.suspend();
    });
  }

  /** Gets the sound ready. A browser lets a page make one only after a press: so this goes in the handler of one. */
  unlock(): void {
    if (!this.page || !('AudioContext' in this.page)) return;
    this.audio ??= new AudioContext();
    this.wake(this.audio);
  }

  /** Plays the sound once; nothing when no press has got it ready. */
  private play(): void {
    const { audio } = this;
    if (!audio) return;
    // As the sound of an alarm: a phone in silent mode plays it too.
    this.useSessionFor('playback');
    if (audio.state === 'running') playChime(audio);
    else this.wake(audio);
  }

  /**
   * Wakes the sound, which a phone puts to sleep when the app is not in front. It can take until the next press: so
   * nothing waits for it to play, or all that waited would play at once. The next time round finds it awake.
   *
   * @param audio - where the page plays its sounds.
   */
  private wake(audio: AudioContext): void {
    if (audio.state !== 'running') audio.resume().catch(() => undefined);
  }

  /**
   * Says what the sounds of the page are for, where the browser asks: the music of another app stops for an alarm alone.
   *
   * @param type - what they are for.
   */
  private useSessionFor(type: 'auto' | 'playback'): void {
    const browser = this.page?.navigator as AudioSessionHolder | undefined;
    if (browser?.audioSession) browser.audioSession.type = type;
  }
}
