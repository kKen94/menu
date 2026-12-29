import { describe, expect, it } from 'vitest';
import { phoneTimerLinkOf } from '@helpers';

describe('Given how long a timer lasts', () => {
  it('Then the address opens the shortcut by its name, with the seconds in words', () => {
    expect.assertions(1);

    // Shortcuts reads a «+» as a plus: a space has to be a %20.
    expect(phoneTimerLinkOf(480)).toBe(
      'shortcuts://run-shortcut?name=Timer%20di%20Menu&input=text&text=Timer%20di%20Menu%3A%20480%20secondi',
    );
  });
});
