import { type Mock, vi } from 'vitest';

/** A note, as the page asked for it. */
interface PlayedNote {
  /** Its frequency, in hertz. */
  frequency: number;
  /** When it starts, in seconds. */
  from: number;
  /** When it stops, in seconds. */
  until: number;
}

/** What stands for the sound of the browser, which jsdom does not have: it plays nothing, and writes down the notes. */
export interface FakeAudio {
  /** The notes asked for so far. */
  notes: PlayedNote[];
  /** What the page made to play its sounds, one each time it did. */
  contexts: { state: AudioContextState; resume: Mock<() => Promise<void>>; suspend: Mock<() => Promise<void>> }[];
}

/**
 * Gives the page a browser with a sound. The spec takes it away with `vi.unstubAllGlobals()`.
 *
 * @returns what the page asks of it.
 */
export function useFakeAudio(): FakeAudio {
  const audio: FakeAudio = { notes: [], contexts: [] };
  vi.stubGlobal(
    'AudioContext',
    class {
      state: AudioContextState = 'suspended';
      readonly currentTime = 10;
      readonly destination = 'the speaker';
      readonly resume = vi.fn(() => {
        this.state = 'running';
        return Promise.resolve();
      });
      readonly suspend = vi.fn(() => {
        this.state = 'suspended';
        return Promise.resolve();
      });

      constructor() {
        audio.contexts.push(this);
      }
    },
  );
  vi.stubGlobal(
    'OscillatorNode',
    class {
      private readonly note: PlayedNote;

      constructor(_context: unknown, { frequency }: { frequency: number }) {
        this.note = { frequency, from: 0, until: 0 };
      }

      connect<T>(next: T): T {
        return next;
      }

      start(from: number): void {
        this.note.from = from;
      }

      stop(until: number): void {
        audio.notes.push({ ...this.note, until });
      }
    },
  );
  vi.stubGlobal(
    'GainNode',
    class {
      readonly gain = { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() };

      connect<T>(next: T): T {
        return next;
      }
    },
  );
  return audio;
}
