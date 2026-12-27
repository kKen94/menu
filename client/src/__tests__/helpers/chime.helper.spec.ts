import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { playChime } from '@helpers';
import { type FakeAudio, useFakeAudio } from '../support/fake-audio';

describe('Given the sound of a timer that has ended', () => {
  let audio: FakeAudio;

  beforeEach(() => {
    audio = useFakeAudio();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('Then it is three notes, one after the other, from now on', () => {
    expect.assertions(1);

    playChime(new AudioContext());

    expect(audio.notes).toEqual([
      { frequency: 880, from: 10, until: 10.5 },
      { frequency: 660, from: 10.22, until: 10.72 },
      { frequency: 880, from: 10.44, until: 10.94 },
    ]);
  });
});
